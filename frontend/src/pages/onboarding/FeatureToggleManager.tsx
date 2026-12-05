import { useState, useEffect } from 'react';
import { Save, AlertCircle } from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useTenantConfig } from '../../context/TenantConfigContext';
import { updateTenantConfig } from '../../services/config.api';
import { extractErrorMessage } from '../../services/api';

export default function FeatureToggleManager() {
  const { availableFeatures, features, refreshConfig } = useTenantConfig();
  const [enabledList, setEnabledList] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setEnabledList(Object.entries(features).filter(([, v]) => v).map(([k]) => k));
  }, [features]);

  const toggleFeature = (name: string) => {
    const meta = availableFeatures.find((f) => f.name === name);
    const isCurrentlyEnabled = enabledList.includes(name);

    if (!isCurrentlyEnabled && meta) {
      const missingDeps = meta.depends_on.filter((dep) => !enabledList.includes(dep));
      if (missingDeps.length > 0) {
        setMessage({
          type: 'error',
          text: `Cannot enable "${name}": requires ${missingDeps.join(', ')} first.`,
        });
        return;
      }
    }

    if (isCurrentlyEnabled) {
      const dependents = availableFeatures.filter(
        (f) => f.depends_on.includes(name) && enabledList.includes(f.name)
      );
      if (dependents.length > 0) {
        setMessage({
          type: 'error',
          text: `Cannot disable "${name}": ${dependents.map((d) => d.name).join(', ')} depend(s) on it.`,
        });
        return;
      }
    }

    setMessage(null);
    setEnabledList((prev) =>
      isCurrentlyEnabled ? prev.filter((f) => f !== name) : [...prev, name]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await updateTenantConfig({ features: enabledList });
      await refreshConfig();
      setMessage({ type: 'success', text: 'Feature configuration saved!' });
    } catch (err) {
      setMessage({ type: 'error', text: extractErrorMessage(err, 'Failed to update features') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Feature Configuration</h2>
          <p className="text-sm text-gray-500">Enable or disable modular retail capabilities for your store</p>
        </div>
        <Button variant="primary" loading={saving} onClick={handleSave}>
          <Save className="w-4 h-4" />
          Save Changes
        </Button>
      </div>

      {message && (
        <div className={`p-3 rounded-lg border text-sm flex items-center gap-2 ${
          message.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : 'bg-rose-50 border-rose-200 text-rose-700'
        }`}>
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {availableFeatures.map((feat) => {
          const isEnabled = enabledList.includes(feat.name);
          return (
            <Card key={feat.name} padding="md">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-gray-900 text-sm">
                      {feat.name.replace(/_/g, ' ').toUpperCase()}
                    </h3>
                    <Badge variant={isEnabled ? 'success' : 'neutral'}>
                      {isEnabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500">{feat.description}</p>
                  {feat.depends_on.length > 0 && (
                    <p className="text-xs text-amber-600 font-medium pt-1">
                      Requires: {feat.depends_on.join(', ')}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleFeature(feat.name)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                    isEnabled ? 'bg-indigo-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                      isEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
