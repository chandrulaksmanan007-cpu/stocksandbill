"""Config validator — dependency graph validation."""
from app.config_engine.registry import feature_registry


def validate_dependencies() -> list[str]:
    """Validate the feature dependency graph. Returns list of error messages."""
    errors = []
    features = feature_registry.get_all_features()

    for fname, fconf in features.items():
        for dep in fconf['depends_on']:
            if dep not in features:
                errors.append(f'{fname} depends on unknown feature: {dep}')

    # Detect circular dependencies
    visited = set()
    path = set()

    def dfs(name):
        if name in path:
            errors.append(f'Circular dependency detected involving: {name}')
            return
        if name in visited:
            return
        path.add(name)
        feature = features.get(name)
        if feature:
            for dep in feature['depends_on']:
                dfs(dep)
        path.discard(name)
        visited.add(name)

    for fname in features:
        dfs(fname)

    return errors


def validate_tenant_config(tenant_id: int) -> list[str]:
    """Validate a tenant's config — check that all dependencies are met."""
    errors = []
    config = feature_registry.get_config(tenant_id)
    features = feature_registry.get_all_features()

    for fname, enabled in config.items():
        if not enabled:
            continue
        feature = features.get(fname)
        if not feature:
            errors.append(f'Unknown feature enabled: {fname}')
            continue
        for dep in feature['depends_on']:
            if not config.get(dep, False):
                errors.append(f'{fname} requires {dep} to be enabled')

    return errors


def get_required_features(feature_name: str) -> list[str]:
    """Get all transitive dependencies for a feature."""
    features = feature_registry.get_all_features()
    result = []
    visited = set()

    def collect(name):
        if name in visited:
            return
        visited.add(name)
        feature = features.get(name)
        if feature:
            for dep in feature['depends_on']:
                collect(dep)
                if dep not in result:
                    result.append(dep)

    collect(feature_name)
    return result
