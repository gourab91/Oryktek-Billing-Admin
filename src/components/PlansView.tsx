import React, { useEffect, useState } from 'react';
import { ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  AppDTO,
  BillingInterval,
  FeatureDTO,
  PlanCategoryDTO,
  PlanDTO,
} from '../contracts';
import { apiRequest, formatInrMinor } from '../lib/apiClient';

function slugifyCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

async function compressImageFileToDataUrl(file: File, maxDim = 512): Promise<string> {
  if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
    throw new Error('Please select a PNG, JPG, or WebP image.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP for tiny size; fallback to PNG if browser returns empty/oversized
    let out = canvas.toDataURL('image/webp', 0.86);
    if (!out.startsWith('data:image/webp') || out.length > 520_000) {
      out = canvas.toDataURL('image/jpeg', 0.84);
    }
    if (out.length > 590_000) {
      out = canvas.toDataURL('image/jpeg', 0.72);
    }
    if (out.length > 590_000) {
      throw new Error('Image is still too large after compression. Try a smaller file.');
    }
    return out;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const PlansView: React.FC = () => {
  const [apps, setApps] = useState<AppDTO[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [categories, setCategories] = useState<PlanCategoryDTO[]>([]);
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [features, setFeatures] = useState<FeatureDTO[]>([]);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add New Category state
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catSlugTouched, setCatSlugTouched] = useState(false);
  const [catDesc, setCatDesc] = useState('');
  const [catImageUrl, setCatImageUrl] = useState<string | null>(null);
  const [catSortOrder, setCatSortOrder] = useState('0');
  const [catSaving, setCatSaving] = useState(false);
  const [uploadingCatId, setUploadingCatId] = useState<string | null>(null);

  // Inline Edit Category state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');
  const [editCatSaving, setEditCatSaving] = useState(false);

  // Add New Plan state
  const [showAddPlan, setShowAddPlan] = useState(false);
  const [newPlanCategoryId, setNewPlanCategoryId] = useState('');
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanCode, setNewPlanCode] = useState('');
  const [newPlanCodeTouched, setNewPlanCodeTouched] = useState(false);
  const [newPlanInterval, setNewPlanInterval] = useState<BillingInterval>('monthly');
  const [newPlanIsFree, setNewPlanIsFree] = useState(false);
  const [newPlanPriceInr, setNewPlanPriceInr] = useState('0');
  const [newPlanPlayProductId, setNewPlanPlayProductId] = useState('');
  const [newPlanPlayBasePlanId, setNewPlanPlayBasePlanId] = useState('');
  const [newPlanVisible, setNewPlanVisible] = useState(true);
  const [newPlanActive, setNewPlanActive] = useState(true);
  const [newPlanFeatures, setNewPlanFeatures] = useState<
    Record<string, { boolValue: boolean; intValue: string }>
  >({});
  const [newPlanSaving, setNewPlanSaving] = useState(false);

  // Inline Edit Plan state
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editPlanName, setEditPlanName] = useState('');
  const [editPlanCategoryId, setEditPlanCategoryId] = useState('');
  const [editPlanInterval, setEditPlanInterval] = useState<BillingInterval>('monthly');
  const [editPlanIsFree, setEditPlanIsFree] = useState(false);
  const [editPlanPlayProductId, setEditPlanPlayProductId] = useState('');
  const [editPlanPlayBasePlanId, setEditPlanPlayBasePlanId] = useState('');
  const [editPlanFeatures, setEditPlanFeatures] = useState<
    Record<string, { boolValue: boolean; intValue: string }>
  >({});
  const [editPlanSaving, setEditPlanSaving] = useState(false);

  const selectedApp = apps.find((a) => a.id === selectedAppId);

  useEffect(() => {
    void (async () => {
      const res = await apiRequest<{ apps: AppDTO[] }>('/admin/v1/apps');
      setApps(res.apps);
      if (res.apps[0]) setSelectedAppId(res.apps[0].id);
    })();
  }, []);

  const loadCatalog = async (appId: string) => {
    setError(null);
    try {
      const [cRes, pRes, fRes] = await Promise.all([
        apiRequest<{ categories: PlanCategoryDTO[] }>(`/admin/v1/categories?appId=${appId}`),
        apiRequest<{ plans: PlanDTO[] }>(`/admin/v1/plans?appId=${appId}`),
        apiRequest<{ features: FeatureDTO[] }>(`/admin/v1/features?appId=${appId}`),
      ]);
      setCategories(cRes.categories);
      setPlans(pRes.plans);
      setFeatures(fRes.features);
      if (cRes.categories.length > 0 && !cRes.categories.some((c) => c.id === newPlanCategoryId)) {
        setNewPlanCategoryId(cRes.categories[0].id);
      }
      const drafts: Record<string, string> = {};
      for (const p of pRes.plans) {
        const inr = p.prices.find((pr) => pr.currency === 'INR');
        drafts[p.id] = inr ? String(inr.amountMinor / 100) : '0';
      }
      setPriceDrafts(drafts);
      setNewPlanFeatures((prev) => {
        const next: Record<string, { boolValue: boolean; intValue: string }> = { ...prev };
        for (const f of fRes.features) {
          if (!next[f.id]) {
            next[f.id] = { boolValue: false, intValue: '1' };
          }
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load plans.');
    }
  };

  useEffect(() => {
    if (selectedAppId) {
      setEditingCatId(null);
      setEditingPlanId(null);
      void loadCatalog(selectedAppId);
    }
  }, [selectedAppId]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId) return;
    setError(null);
    setNotice(null);
    setCatSaving(true);
    try {
      await apiRequest('/admin/v1/categories', {
        method: 'POST',
        body: JSON.stringify({
          appId: selectedAppId,
          name: catName.trim(),
          slug: slugifyCode(catSlug || catName),
          description: catDesc.trim(),
          imageUrl: catImageUrl,
          sortOrder: Number.parseInt(catSortOrder, 10) || 0,
          isVisible: true,
          isActive: true,
        }),
      });
      setCatName('');
      setCatSlug('');
      setCatSlugTouched(false);
      setCatDesc('');
      setCatImageUrl(null);
      setCatSortOrder('0');
      setShowAddCategory(false);
      setNotice('Category created.');
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category.');
    } finally {
      setCatSaving(false);
    }
  };

  const startEditCategory = (cat: PlanCategoryDTO) => {
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatDesc(cat.description || '');
    setError(null);
    setNotice(null);
  };

  const saveEditCategory = async (catId: string) => {
    if (!editCatName.trim()) {
      setError('Category name cannot be empty.');
      return;
    }
    setError(null);
    setNotice(null);
    setEditCatSaving(true);
    try {
      await apiRequest(`/admin/v1/categories/${catId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editCatName.trim(),
          description: editCatDesc.trim(),
        }),
      });
      setEditingCatId(null);
      setNotice('Category updated.');
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update category.');
    } finally {
      setEditCatSaving(false);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId) return;
    if (!newPlanCategoryId) {
      setError('Create or select a category first.');
      return;
    }
    const codeValue = slugifyCode(newPlanCode || `${selectedApp?.appKey ?? 'app'}_${newPlanName}`);
    const priceNum = newPlanIsFree ? 0 : Number(newPlanPriceInr || '0');
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setError('Enter a valid INR price.');
      return;
    }

    setError(null);
    setNotice(null);
    setNewPlanSaving(true);
    try {
      const featureAssignments = features.map((f) => {
        const draft = newPlanFeatures[f.id] ?? { boolValue: false, intValue: '1' };
        return f.valueType === 'integer'
          ? { featureId: f.id, intValue: Math.max(0, Number.parseInt(draft.intValue, 10) || 0), boolValue: null }
          : { featureId: f.id, boolValue: Boolean(draft.boolValue), intValue: null };
      });

      await apiRequest('/admin/v1/plans', {
        method: 'POST',
        body: JSON.stringify({
          appId: selectedAppId,
          categoryId: newPlanCategoryId,
          code: codeValue,
          name: newPlanName.trim(),
          planType: 'base',
          billingInterval: newPlanIsFree ? 'none' : newPlanInterval,
          isFreeTier: newPlanIsFree,
          isVisible: newPlanVisible,
          isActive: newPlanActive,
          currency: 'INR',
          amountMinor: Math.round(priceNum * 100),
          googlePlayProductId: newPlanPlayProductId.trim() || null,
          googlePlayBasePlanId: newPlanPlayBasePlanId.trim() || null,
          featureAssignments,
        }),
      });

      setNewPlanName('');
      setNewPlanCode('');
      setNewPlanCodeTouched(false);
      setNewPlanInterval('monthly');
      setNewPlanIsFree(false);
      setNewPlanPriceInr('0');
      setNewPlanPlayProductId('');
      setNewPlanPlayBasePlanId('');
      setNewPlanVisible(true);
      setNewPlanActive(true);
      setShowAddPlan(false);
      setNotice(`Created plan "${newPlanName.trim()}". It is now available in Coupons automatically.`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create plan.');
    } finally {
      setNewPlanSaving(false);
    }
  };

  const startEditPlan = (plan: PlanDTO) => {
    setEditingPlanId(plan.id);
    setEditPlanName(plan.name);
    setEditPlanCategoryId(plan.categoryId);
    setEditPlanInterval(plan.billingInterval);
    setEditPlanIsFree(plan.isFreeTier);
    setEditPlanPlayProductId(plan.googlePlayProductId || '');
    setEditPlanPlayBasePlanId(plan.googlePlayBasePlanId || '');
    const featMap: Record<string, { boolValue: boolean; intValue: string }> = {};
    for (const f of features) {
      const existing = plan.features.find((pf) => pf.featureId === f.id);
      featMap[f.id] = {
        boolValue: Boolean(existing?.boolValue),
        intValue: existing?.intValue !== null && existing?.intValue !== undefined ? String(existing.intValue) : '0',
      };
    }
    setEditPlanFeatures(featMap);
    setError(null);
    setNotice(null);
  };

  const saveEditPlan = async (plan: PlanDTO) => {
    if (!editPlanName.trim()) {
      setError('Plan name cannot be empty.');
      return;
    }
    setError(null);
    setNotice(null);
    setEditPlanSaving(true);
    try {
      await apiRequest(`/admin/v1/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editPlanName.trim(),
          categoryId: editPlanCategoryId,
          billingInterval: editPlanIsFree ? 'none' : editPlanInterval,
          isFreeTier: editPlanIsFree,
          googlePlayProductId: editPlanPlayProductId.trim() || null,
          googlePlayBasePlanId: editPlanPlayBasePlanId.trim() || null,
        }),
      });

      if (features.length > 0) {
        const assignments = features.map((f) => {
          const draft = editPlanFeatures[f.id] ?? { boolValue: false, intValue: '0' };
          return f.valueType === 'integer'
            ? { featureId: f.id, intValue: Math.max(0, Number.parseInt(draft.intValue, 10) || 0), boolValue: null }
            : { featureId: f.id, boolValue: Boolean(draft.boolValue), intValue: null };
        });
        await apiRequest(`/admin/v1/plans/${plan.id}/features`, {
          method: 'PUT',
          body: JSON.stringify({ assignments }),
        });
      }

      setEditingPlanId(null);
      setNotice(`Updated plan "${editPlanName.trim()}".`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update plan.');
    } finally {
      setEditPlanSaving(false);
    }
  };

  const togglePlanField = async (
    plan: PlanDTO,
    field: 'isActive' | 'isVisible',
    value: boolean
  ) => {
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: value }),
      });
      setNotice(`Updated ${plan.name}.`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update plan.');
    }
  };

  const handleCategoryImageUpload = async (cat: PlanCategoryDTO, file: File | null) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    setUploadingCatId(cat.id);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 512);
      await apiRequest(`/admin/v1/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ imageUrl: dataUrl }),
      });
      setNotice(`Uploaded image for category "${cat.name}".`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload category image.');
    } finally {
      setUploadingCatId(null);
    }
  };

  const handleRemoveCategoryImage = async (cat: PlanCategoryDTO) => {
    setError(null);
    setNotice(null);
    setUploadingCatId(cat.id);
    try {
      await apiRequest(`/admin/v1/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ imageUrl: null }),
      });
      setNotice(`Removed image from category "${cat.name}".`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove category image.');
    } finally {
      setUploadingCatId(null);
    }
  };

  const toggleCategoryField = async (
    cat: PlanCategoryDTO,
    field: 'isActive' | 'isVisible',
    value: boolean
  ) => {
    try {
      await apiRequest(`/admin/v1/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: value }),
      });
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update category.');
    }
  };

  const saveInrPrice = async (plan: PlanDTO) => {
    const raw = Number(priceDrafts[plan.id] ?? '0');
    if (Number.isNaN(raw) || raw < 0) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/admin/v1/plans/${plan.id}/price`, {
        method: 'PUT',
        body: JSON.stringify({ currency: 'INR', amountMinor: Math.round(raw * 100) }),
      });
      setNotice(`Saved INR price for ${plan.name}.`);
      await loadCatalog(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save price.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A]">Plans &amp; Categories</h2>
          <p className="text-sm text-[#64748B]">
            Add new plans/categories, rename existing ones, set INR prices, and configure features.
            Coupons automatically include newly added plans.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedAppId}
            onChange={(e) => setSelectedAppId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold"
          >
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setShowAddCategory((v) => !v);
              setShowAddPlan(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Category
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddPlan((v) => !v);
              setShowAddCategory(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Plan
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-sm text-[#15803D]">
          {notice}
        </div>
      )}

      {/* Add New Category Form */}
      {showAddCategory && (
        <form
          onSubmit={(e) => void handleCreateCategory(e)}
          className="bg-white border-2 border-[#CBD5E1] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0F172A]">Create New Category</h3>
            <button
              type="button"
              onClick={() => setShowAddCategory(false)}
              className="text-xs font-semibold text-[#64748B] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => {
                setCatName(e.target.value);
                if (!catSlugTouched) setCatSlug(slugifyCode(e.target.value));
              }}
              placeholder="Category Name (e.g. Starter)"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
            <input
              type="text"
              required
              value={catSlug}
              onChange={(e) => {
                setCatSlugTouched(true);
                setCatSlug(e.target.value);
              }}
              placeholder="Slug (e.g. starter)"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm font-mono"
            />
            <input
              type="number"
              value={catSortOrder}
              onChange={(e) => setCatSortOrder(e.target.value)}
              placeholder="Sort Order (e.g. 2)"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
          </div>
          <input
            type="text"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Short description (optional)"
            className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            {catImageUrl && (
              <img
                src={catImageUrl}
                alt="Category preview"
                className="w-12 h-12 rounded-xl object-cover border border-[#CBD5E1]"
              />
            )}
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F172A] cursor-pointer">
              <ImagePlus className="w-4 h-4 text-[#1D4ED8]" />
              {catImageUrl ? 'Change Image' : 'Upload Category Image'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  e.target.value = '';
                  if (!file) return;
                  void compressImageFileToDataUrl(file, 512)
                    .then((url) => setCatImageUrl(url))
                    .catch((err) =>
                      setError(err instanceof Error ? err.message : 'Could not load image.')
                    );
                }}
              />
            </label>
            {catImageUrl && (
              <button
                type="button"
                onClick={() => setCatImageUrl(null)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
            <span className="text-[11px] text-[#64748B]">
              PNG, JPG, or WebP (auto-resized to 512px)
            </span>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={catSaving}
              className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {catSaving ? 'Creating...' : 'Create Category'}
            </button>
          </div>
        </form>
      )}

      {/* Add New Plan Form */}
      {showAddPlan && (
        <form
          onSubmit={(e) => void handleCreatePlan(e)}
          className="bg-white border-2 border-[#1D4ED8] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0F172A]">Add New Plan</h3>
            <button
              type="button"
              onClick={() => setShowAddPlan(false)}
              className="text-xs font-semibold text-[#64748B] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Category</label>
              <select
                required
                value={newPlanCategoryId}
                onChange={(e) => setNewPlanCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Plan Name</label>
              <input
                type="text"
                required
                value={newPlanName}
                onChange={(e) => {
                  setNewPlanName(e.target.value);
                  if (!newPlanCodeTouched) {
                    const prefix = selectedApp?.appKey ? `${selectedApp.appKey}_` : '';
                    setNewPlanCode(`${prefix}${slugifyCode(e.target.value)}`);
                  }
                }}
                placeholder="e.g. OryFend Pro Monthly"
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Plan Code</label>
              <input
                type="text"
                required
                value={newPlanCode}
                onChange={(e) => {
                  setNewPlanCodeTouched(true);
                  setNewPlanCode(e.target.value);
                }}
                placeholder="e.g. oryfend_starter_monthly"
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Billing Interval
              </label>
              <select
                disabled={newPlanIsFree}
                value={newPlanIsFree ? 'none' : newPlanInterval}
                onChange={(e) => setNewPlanInterval(e.target.value as BillingInterval)}
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm disabled:opacity-50"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="none">None (Free)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                INR Price (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                disabled={newPlanIsFree}
                value={newPlanIsFree ? '0' : newPlanPriceInr}
                onChange={(e) => setNewPlanPriceInr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm disabled:opacity-50"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-5 text-xs font-semibold text-[#334155]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPlanIsFree}
                  onChange={(e) => setNewPlanIsFree(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                Free Forever
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPlanVisible}
                  onChange={(e) => setNewPlanVisible(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                Visible
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPlanActive}
                  onChange={(e) => setNewPlanActive(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                Active
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newPlanPlayProductId}
              onChange={(e) => setNewPlanPlayProductId(e.target.value)}
              placeholder="Google Play Product ID (optional)"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
            <input
              type="text"
              value={newPlanPlayBasePlanId}
              onChange={(e) => setNewPlanPlayBasePlanId(e.target.value)}
              placeholder="Google Play Base Plan ID (optional)"
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
            />
          </div>

          {features.length > 0 && (
            <div className="space-y-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                Plan Features
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {features.map((f) => {
                  const val = newPlanFeatures[f.id] ?? { boolValue: false, intValue: '1' };
                  return (
                    <div key={f.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#334155]">{f.key}</span>
                      {f.valueType === 'integer' ? (
                        <input
                          type="number"
                          min="0"
                          value={val.intValue}
                          onChange={(e) =>
                            setNewPlanFeatures((prev) => ({
                              ...prev,
                              [f.id]: { ...val, intValue: e.target.value },
                            }))
                          }
                          className="w-20 px-2 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                        />
                      ) : (
                        <input
                          type="checkbox"
                          checked={val.boolValue}
                          onChange={(e) =>
                            setNewPlanFeatures((prev) => ({
                              ...prev,
                              [f.id]: { ...val, boolValue: e.target.checked },
                            }))
                          }
                          className="w-4 h-4 accent-[#1D4ED8]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={newPlanSaving}
              className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {newPlanSaving ? 'Creating...' : 'Create Plan'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {categories.map((cat) => {
          const catPlans = plans.filter((p) => p.categoryId === cat.id);
          const isEditingCat = editingCatId === cat.id;
          return (
            <div key={cat.id} className="bg-white border border-[#DCE1E8] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DCE1E8] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
                {isEditingCat ? (
                  <div className="flex-1 min-w-[260px] flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editCatName}
                      onChange={(e) => setEditCatName(e.target.value)}
                      placeholder="Category Name"
                      className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-sm font-semibold"
                    />
                    <input
                      type="text"
                      value={editCatDesc}
                      onChange={(e) => setEditCatDesc(e.target.value)}
                      placeholder="Description"
                      className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                    />
                    <button
                      type="button"
                      disabled={editCatSaving}
                      onClick={() => void saveEditCategory(cat.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#475569] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    {cat.imageUrl ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-12 h-12 rounded-xl object-cover border border-[#CBD5E1] bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl border border-dashed border-[#CBD5E1] bg-white flex items-center justify-center text-[#94A3B8] shrink-0">
                        <ImagePlus className="w-5 h-5" />
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#0F172A]">{cat.name}</h3>
                        <button
                          type="button"
                          onClick={() => startEditCategory(cat)}
                          title="Rename category"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Rename
                        </button>
                        <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline cursor-pointer">
                          <ImagePlus className="w-3 h-3" />
                          {uploadingCatId === cat.id
                            ? 'Uploading...'
                            : cat.imageUrl
                              ? 'Change Image'
                              : 'Upload Image'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            disabled={uploadingCatId === cat.id}
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              e.target.value = '';
                              void handleCategoryImageUpload(cat, file);
                            }}
                          />
                        </label>
                        {cat.imageUrl && (
                          <button
                            type="button"
                            disabled={uploadingCatId === cat.id}
                            onClick={() => void handleRemoveCategoryImage(cat)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B]">{cat.description}</p>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-4 text-xs font-semibold">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cat.isVisible}
                      onChange={(e) => void toggleCategoryField(cat, 'isVisible', e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    Visible
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cat.isActive}
                      onChange={(e) => void toggleCategoryField(cat, 'isActive', e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    Active
                  </label>
                </div>
              </div>

              <div className="divide-y divide-[#DCE1E8]">
                {catPlans.length === 0 && (
                  <p className="p-5 text-xs text-[#64748B]">
                    No plans in this category yet. Click <strong>Add New Plan</strong> above to create one.
                  </p>
                )}
                {catPlans.map((plan) => {
                  const inr = plan.prices.find((pr) => pr.currency === 'INR');
                  const isEditingPlan = editingPlanId === plan.id;
                  return (
                    <div key={plan.id} className="p-5 space-y-3">
                      {isEditingPlan ? (
                        <div className="space-y-3 p-4 rounded-xl bg-[#EFF6FF]/60 border border-[#BFDBFE]">
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Plan Name
                              </label>
                              <input
                                type="text"
                                value={editPlanName}
                                onChange={(e) => setEditPlanName(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-sm font-semibold"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Category
                              </label>
                              <select
                                value={editPlanCategoryId}
                                onChange={(e) => setEditPlanCategoryId(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-sm"
                              >
                                {categories.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Billing Interval
                              </label>
                              <select
                                disabled={editPlanIsFree}
                                value={editPlanIsFree ? 'none' : editPlanInterval}
                                onChange={(e) =>
                                  setEditPlanInterval(e.target.value as BillingInterval)
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-sm disabled:opacity-50"
                              >
                                <option value="monthly">Monthly</option>
                                <option value="yearly">Yearly</option>
                                <option value="none">None (Free)</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Play Product ID
                              </label>
                              <input
                                type="text"
                                value={editPlanPlayProductId}
                                onChange={(e) => setEditPlanPlayProductId(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#334155] mb-1">
                                Play Base Plan ID
                              </label>
                              <input
                                type="text"
                                value={editPlanPlayBasePlanId}
                                onChange={(e) => setEditPlanPlayBasePlanId(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                              />
                            </div>
                            <label className="inline-flex items-center gap-2 pt-5 text-xs font-semibold text-[#334155] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editPlanIsFree}
                                onChange={(e) => setEditPlanIsFree(e.target.checked)}
                                className="accent-[#1D4ED8]"
                              />
                              Free Forever
                            </label>
                          </div>

                          {features.length > 0 && (
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[#BFDBFE]">
                              {features.map((f) => {
                                const val = editPlanFeatures[f.id] ?? {
                                  boolValue: false,
                                  intValue: '0',
                                };
                                return (
                                  <div
                                    key={f.id}
                                    className="flex items-center justify-between gap-2 text-xs"
                                  >
                                    <span className="font-semibold text-[#334155]">{f.key}</span>
                                    {f.valueType === 'integer' ? (
                                      <input
                                        type="number"
                                        min="0"
                                        value={val.intValue}
                                        onChange={(e) =>
                                          setEditPlanFeatures((prev) => ({
                                            ...prev,
                                            [f.id]: { ...val, intValue: e.target.value },
                                          }))
                                        }
                                        className="w-20 px-2 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs"
                                      />
                                    ) : (
                                      <input
                                        type="checkbox"
                                        checked={val.boolValue}
                                        onChange={(e) =>
                                          setEditPlanFeatures((prev) => ({
                                            ...prev,
                                            [f.id]: { ...val, boolValue: e.target.checked },
                                          }))
                                        }
                                        className="w-4 h-4 accent-[#1D4ED8]"
                                      />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingPlanId(null)}
                              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#475569] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={editPlanSaving}
                              onClick={() => void saveEditPlan(plan)}
                              className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {editPlanSaving ? 'Saving...' : 'Save Changes'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[#0F172A]">{plan.name}</span>
                                <button
                                  type="button"
                                  onClick={() => startEditPlan(plan)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  Edit
                                </button>
                                {plan.planType === 'addon' && (
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] font-semibold">
                                    Add-on
                                  </span>
                                )}
                                <span className="text-xs px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold">
                                  {plan.billingInterval}
                                </span>
                                {plan.isFreeTier && (
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#15803D] font-semibold">
                                    Free Forever
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-mono text-[#64748B]">
                                {plan.code}
                                {plan.googlePlayProductId
                                  ? ` · Play: ${plan.googlePlayProductId} / ${plan.googlePlayBasePlanId ?? '-'}`
                                  : ''}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 text-xs font-semibold">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={plan.isVisible}
                                  onChange={(e) =>
                                    void togglePlanField(plan, 'isVisible', e.target.checked)
                                  }
                                  className="accent-[#1D4ED8]"
                                />
                                Visible
                              </label>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={plan.isActive}
                                  onChange={(e) =>
                                    void togglePlanField(plan, 'isActive', e.target.checked)
                                  }
                                  className="accent-[#1D4ED8]"
                                />
                                Active
                              </label>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex flex-wrap gap-2">
                              {plan.features.map((f) => (
                                <span
                                  key={f.featureId}
                                  className="text-xs px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#334155] font-medium"
                                >
                                  {f.key}:{' '}
                                  <strong>
                                    {f.valueType === 'integer'
                                      ? f.intValue
                                      : f.boolValue
                                        ? 'ON'
                                        : 'OFF'}
                                  </strong>
                                </span>
                              ))}
                            </div>

                            {!plan.isFreeTier && (
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-[#64748B]">
                                  INR ({formatInrMinor(inr?.amountMinor ?? 0)}):
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={priceDrafts[plan.id] ?? '0'}
                                  onChange={(e) =>
                                    setPriceDrafts((prev) => ({
                                      ...prev,
                                      [plan.id]: e.target.value,
                                    }))
                                  }
                                  className="w-24 px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-sm"
                                />
                                <button
                                  onClick={() => void saveInrPrice(plan)}
                                  className="px-3 py-1 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Save ₹
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
