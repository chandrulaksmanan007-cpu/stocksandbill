"""Feature registry — register, enable/disable, and query features per tenant."""
import json


class FeatureRegistry:
    """Manages feature flags and dependencies per tenant."""

    def __init__(self):
        self._features: dict[str, dict] = {}
        self._tenant_configs: dict[int, dict[str, bool]] = {}

    def register(self, feature_name: str, depends_on: list[str] = None,
                 industry: str = None, description: str = ''):
        """Register a feature in the global registry."""
        self._features[feature_name] = {
            'name': feature_name,
            'depends_on': depends_on or [],
            'industry': industry,
            'description': description,
        }

    def is_enabled(self, tenant_id: int, feature_name: str) -> bool:
        """Check if a feature is enabled for a tenant."""
        tenant_conf = self._tenant_configs.get(tenant_id, {})
        return tenant_conf.get(feature_name, False)

    def enable(self, tenant_id: int, feature_name: str):
        """Enable a feature for a tenant, respecting dependencies."""
        if feature_name not in self._features:
            raise ValueError(f'Unknown feature: {feature_name}')

        feature = self._features[feature_name]
        for dep in feature['depends_on']:
            if not self.is_enabled(tenant_id, dep):
                raise ValueError(
                    f'Cannot enable {feature_name}: depends on {dep} which is not enabled'
                )

        if tenant_id not in self._tenant_configs:
            self._tenant_configs[tenant_id] = {}
        self._tenant_configs[tenant_id][feature_name] = True

    def disable(self, tenant_id: int, feature_name: str):
        """Disable a feature for a tenant, checking dependents."""
        # Check if any enabled feature depends on this one
        tenant_conf = self._tenant_configs.get(tenant_id, {})
        for fname, fconf in self._features.items():
            if feature_name in fconf['depends_on'] and tenant_conf.get(fname, False):
                raise ValueError(
                    f'Cannot disable {feature_name}: {fname} depends on it'
                )

        if tenant_id in self._tenant_configs:
            self._tenant_configs[tenant_id][feature_name] = False

    def get_config(self, tenant_id: int) -> dict[str, bool]:
        """Get all feature states for a tenant."""
        return dict(self._tenant_configs.get(tenant_id, {}))

    def get_all_features(self) -> dict[str, dict]:
        """Get all registered features."""
        return dict(self._features)

    def apply_template(self, tenant_id: int, template: dict):
        """Apply a template to a tenant's configuration."""
        if tenant_id not in self._tenant_configs:
            self._tenant_configs[tenant_id] = {}

        enabled = template.get('features', [])
        disabled = template.get('disabled', [])

        for feature_name in enabled:
            if feature_name in self._features:
                self._tenant_configs[tenant_id][feature_name] = True

        for feature_name in disabled:
            if feature_name in self._features:
                self._tenant_configs[tenant_id][feature_name] = False


# Global singleton
feature_registry = FeatureRegistry()
