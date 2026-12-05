import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Layers, ToggleRight, UserPlus, Check, ArrowRight, ArrowLeft } from 'lucide-react';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { useTenantConfig } from '../../context/TenantConfigContext';
import { useLanguage } from '../../context/LanguageContext';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../i18n/translations';
import { updateTenantConfig } from '../../services/config.api';
import { register as registerUser } from '../../services/auth.api';
import { extractErrorMessage } from '../../services/api';

const steps = [
  { id: 1, label: 'Business Info', icon: Store },
  { id: 2, label: 'Industry', icon: Layers },
  { id: 3, label: 'Features', icon: ToggleRight },
  { id: 4, label: 'Add Staff', icon: UserPlus },
];

export default function SetupWizard() {
  const navigate = useNavigate();
  const { tenantInfo, availableFeatures, features, refreshConfig } = useTenantConfig();
  const { language, setLanguage } = useLanguage();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Business form
  const [name, setName] = useState(tenantInfo?.name || 'Demo Retail Store');
  const [gstin, setGstin] = useState(tenantInfo?.gstin || '29ABCDE1234F1Z5');
  const [address, setAddress] = useState(tenantInfo?.address || '123 MG Road, Bengaluru');
  const [phone, setPhone] = useState(tenantInfo?.phone || '+91 9876543210');

  // Features
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(
    Object.entries(features).filter(([, v]) => v).map(([k]) => k)
  );

  // Staff user
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState('cashier');

  useEffect(() => {
    if (tenantInfo) {
      setName(tenantInfo.name);
      setGstin(tenantInfo.gstin);
      setAddress(tenantInfo.address);
      setPhone(tenantInfo.phone);
    }
    const active = Object.entries(features).filter(([, v]) => v).map(([k]) => k);
    if (active.length > 0) setSelectedFeatures(active);
  }, [tenantInfo, features]);

  const toggleFeature = (fname: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(fname) ? prev.filter((f) => f !== fname) : [...prev, fname]
    );
  };

  const handleFinish = async () => {
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      await updateTenantConfig({
        name,
        gstin,
        address,
        phone,
        language,
        industry_type: 'retail',
        features: selectedFeatures,
      });

      if (staffEmail && staffPassword) {
        await registerUser({
          email: staffEmail,
          password: staffPassword,
          full_name: staffName || staffEmail.split('@')[0],
          role: staffRole,
          tenant_id: tenantInfo?.id,
        } as unknown as Parameters<typeof registerUser>[0]);
      }

      await refreshConfig();
      setSuccessMsg('Store setup saved successfully!');
      setTimeout(() => navigate('/pos'), 800);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save configuration'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Store Setup Wizard</h2>
          <p className="text-sm text-gray-500">Configure your Indian GST retail terminal in under a minute</p>
        </div>
        <Button variant="ghost" onClick={() => navigate('/pos')}>
          Skip to POS
        </Button>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-4 gap-2">
        {steps.map((s) => {
          const Icon = s.icon;
          const active = step === s.id;
          const done = step > s.id;
          return (
            <button
              key={s.id}
              onClick={() => setStep(s.id)}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-colors ${
                active
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-gray-200 bg-white text-gray-500'
              }`}
            >
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                active ? 'bg-indigo-600 text-white' : done ? 'bg-emerald-500 text-white' : 'bg-gray-100'
              }`}>
                {done ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
              </div>
              <span className="text-xs font-semibold">{s.label}</span>
            </button>
          );
        })}
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}
      {successMsg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{successMsg}</div>}

      <Card padding="lg">
        {step === 1 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Business & GST Details</h3>
            <Input label="Store / Business Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <div className="grid grid-cols-2 gap-4">
              <Input label="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="29ABCDE1234F1Z5" />
              <Input label="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 9876543210" />
            </div>
            <Input label="Store Address" value={address} onChange={(e) => setAddress(e.target.value)} />
            <Select
              label="Store Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode, false)}
              options={SUPPORTED_LANGUAGES.map((l) => ({
                value: l.code,
                label: `${l.nativeName} (${l.name})`,
              }))}
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Select Industry Package</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border-2 border-indigo-600 bg-indigo-50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-900">Retail</span>
                  <Badge variant="info">Active</Badge>
                </div>
                <p className="text-xs text-gray-600">Barcode scanning, GST slabs, MRP pricing, shift cash reconciliation.</p>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 opacity-60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-700">Restaurant</span>
                  <Badge variant="neutral">Phase 2</Badge>
                </div>
                <p className="text-xs text-gray-500">KOT printing, table management, split kitchen orders.</p>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 opacity-60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-700">Pharmacy</span>
                  <Badge variant="neutral">Phase 2</Badge>
                </div>
                <p className="text-xs text-gray-500">Batch/expiry tracking, Schedule-H compliance, prescriptions.</p>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Enable Store Features</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableFeatures.map((feat) => {
                const enabled = selectedFeatures.includes(feat.name);
                return (
                  <label
                    key={feat.name}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${
                      enabled ? 'border-indigo-500 bg-indigo-50/50' : 'border-gray-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => toggleFeature(feat.name)}
                      className="mt-1 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-900">{feat.name.replace(/_/g, ' ').toUpperCase()}</p>
                      <p className="text-xs text-gray-500">{feat.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Add a Cashier / Manager (Optional)</h3>
            <p className="text-xs text-gray-500">Leave blank if you only want to use the existing demo accounts.</p>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Full Name" value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Priya Sharma" />
              <Select
                label="Role"
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
                options={[
                  { value: 'cashier', label: 'Cashier' },
                  { value: 'manager', label: 'Manager' },
                  { value: 'admin', label: 'Admin' },
                ]}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Email" type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="priya@store.in" />
              <Input label="Password" type="password" value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} placeholder="Min 6 chars" />
            </div>
          </div>
        )}

        <div className="flex justify-between mt-6 pt-4 border-t border-gray-200">
          <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft className="w-4 h-4" />
            Previous
          </Button>
          {step < 4 ? (
            <Button variant="primary" onClick={() => setStep((s) => s + 1)}>
              Next
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button variant="success" loading={saving} onClick={handleFinish}>
              <Check className="w-4 h-4" />
              Save & Launch POS
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
