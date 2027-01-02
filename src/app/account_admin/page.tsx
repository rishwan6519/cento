"use client";
import React, { useState, useEffect, useCallback } from "react";
import toast, { Toaster } from "react-hot-toast";
import {
  LayoutDashboard,
  Store,
  Users,
  Settings2,
  User,
  HeadphonesIcon,
  LogOut,
  Search,
  Bell,
  ChevronDown,
  Monitor,
  AlertTriangle,
  ArrowRight,
  Plus,
  TrendingUp,
  MapPin,
  MonitorSmartphone,
  Save,
  Edit,
  Trash2,
  Clock,
  Building2,
  ShieldCheck,
  Megaphone,
  Mic,
  Volume2,
  FolderOpen,
  Check,
  Hash,
  Music,
  List as ListIcon,
  Mail,
  Wifi,
  WifiOff,
  MonitorPlay,
  Film,
  Rocket,
  QrCode
} from "lucide-react";
import CreateAnnouncementWizard from "../components/CreateAnnouncementWizard";
import StoreAnnouncementSettings from "@/components/Announcement/StoreAnnouncementSettings";
import SubUsersView from "../components/SubUsersView";
import AuditLogsView from "../components/AuditLogsView";
import { useRouter } from "next/navigation";
import AIVideoTemplatesView from "../store_user/AIVideoTemplatesView";
import MediaLibraryView from "../store_user/MediaLibraryView";
import SocialSchedulerView from "../store_user/SocialSchedulerView";
import OffersAdsPanel from "@/components/SocialBoost/OffersAdsPanel";
import TemplateEditorView from "../store_user/TemplateEditorView";
import ViewAllCampaigns from "../store_user/ViewAllCampaigns";
import CreateMediaPlaylist from "../store_user/CreateMediaPlaylist";
import TimelineSchedulesView from "../store_user/TimelineSchedulesView";
import BarcodePrinterModule from "@/components/BarcodePrinter/BarcodePrinterModule";

// --- Sub-components for different views ---

const DashboardView = ({ setActiveView, userData }: { setActiveView: (view: string) => void, userData?: any }) => {
  const [stats, setStats] = useState({ stores: 0, devices: 0, video: 0, audio: 0, marketingUsers: 0, storesNoDevices: 0, devicesNoStores: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userData?._id || !userData?.customerId) return;
    const fetchStats = async () => {
      try {
        const [devicesRes, usersRes, assignRes] = await Promise.all([
          fetch(`/api/devices?customerId=${userData.customerId}`),
          fetch(`/api/user?controllerId=${userData._id}`),
          fetch(`/api/assign-device?customerId=${userData.customerId}`)
        ]);
        const dData = await devicesRes.json();
        const uData = await usersRes.json();
        const aData = await assignRes.json();
        
        let devicesArr = Array.isArray(dData) ? dData : [];
        let allUsers = uData.success && Array.isArray(uData.data) ? uData.data : [];
        let storesArr = allUsers.filter((u:any) => u.role === 'store');
        let assignments = aData.success && Array.isArray(aData.data) ? aData.data : (aData.data || aData.assignments || []);
        
        let video = 0; let audio = 0;
        devicesArr.forEach(d => {
          if (d.typeId?.name?.toLowerCase().includes('video')) video++;
          else if (d.typeId?.name?.toLowerCase().includes('audio')) audio++;
        });

        const assignedStoreIds = new Set(assignments.map((a: any) => a.userId?._id || a.userId));
        let storesNoDevices = storesArr.filter((s: any) => !assignedStoreIds.has(s._id)).length;

        setStats({
          stores: storesArr.length,
          devices: devicesArr.length,
          video,
          audio,
          marketingUsers: allUsers.filter((u:any) => u.role === 'account_marketing').length,
          storesNoDevices: storesNoDevices,
          devicesNoStores: 0
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [userData]);

  const userName = userData?.operatorName || userData?.username || "John Miller";

  return (
  <div className="space-y-8 pb-12">
    {/* Welcome Banner */}
    <div className="bg-[#1A454D] rounded-3xl p-8 text-white shadow-xl">
      <h1 className="text-3xl font-bold mb-2">Welcome back, {userName} !</h1>
      <p className="text-white/80 mb-8">Here's what's happening with your accounts today.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white/10 rounded-2xl p-6 border border-white/10 relative overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-[#A1F4FD]">Total Stores</h3>
            <Store size={20} className="text-[#A1F4FD]" />
          </div>
          <h2 className="text-5xl font-bold text-white">{loading ? "-" : stats.stores}</h2>
        </div>

        <div className="bg-white/10 rounded-2xl p-6 border border-white/10 relative overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-[#A1F4FD]">Total devices</h3>
            <Monitor size={20} className="text-[#A1F4FD]" />
          </div>
          <h2 className="text-5xl font-bold text-white mb-3">{loading ? "-" : stats.devices}</h2>
          <div className="flex items-center gap-4 text-xs text-white/50 font-medium">
            <span className="text-white">Video devices : {loading ? "-" : stats.video}</span>
            <span className="w-px h-3 bg-white/20"></span>
            <span className="text-white">Audio devices : {loading ? "-" : stats.audio}</span>
          </div>
        </div>

        <div className="bg-white/10 rounded-2xl p-6 border border-white/10 relative overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-[#A1F4FD]">Central marketing users</h3>
            <User size={20} className="text-[#A1F4FD]" />
          </div>
          <h2 className="text-5xl font-bold text-white">{loading ? "-" : stats.marketingUsers}</h2>
        </div>
      </div>
    </div>

    {/* Middle Layout Grid */}
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
      <div>
        {/* Attention Required Section */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-[#1A454D] text-white rounded-lg">
              <AlertTriangle size={20} />
            </div>
            <h2 className="text-xl font-bold text-gray-900">Attention Required</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-1 gap-4 max-w-md">
            <div className="bg-white rounded-3xl p-6 border-l-4 border-l-[#FF5722] shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-full bg-orange-50 flex items-center justify-center mb-6">
                <Monitor className="text-[#FF5722]" size={20} />
              </div>
              <h3 className="text-sm font-medium text-gray-800 mb-4 h-10">Stores with no devices assigned</h3>
              <div className="text-4xl font-bold text-gray-900 mb-6">{stats.storesNoDevices}</div>
              <button onClick={() => setActiveView("all_stores")} className="text-[#FF5722] text-sm flex items-center gap-2 font-bold hover:gap-3 transition-all">
                Check now <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sidebar - Quick Actions */}
      <div>
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 sticky top-0">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Quick Actions</h3>
          <div className="space-y-4">
            <button 
              onClick={() => setActiveView("onboard_store")}
              className="w-full py-4 px-6 bg-[#FF5722] text-white rounded-2xl font-bold hover:bg-[#F4511E] transition-all flex items-center justify-between shadow-lg shadow-[#FF5722]/20 group"
            >
              Onboard new store
              <Plus size={20} className="group-hover:scale-125 transition-transform" />
            </button>
            <button 
              onClick={() => setActiveView("connect_devices")}
              className="w-full py-4 px-6 bg-[#00BCD4] text-white rounded-2xl font-bold hover:bg-[#00ACC1] transition-all flex items-center justify-between shadow-lg shadow-[#00BCD4]/20 group"
            >
              Assign new device
              <Plus size={20} className="group-hover:scale-125 transition-transform" />
            </button>
            <button 
              onClick={() => setActiveView("onboard_user")}
              className="w-full py-4 px-6 bg-white border-2 border-gray-100 text-gray-900 rounded-2xl font-bold hover:border-gray-200 hover:bg-gray-50 transition-all flex items-center justify-between group"
            >
              <span className="text-left w-full mr-2">Assign new central marketing user</span>
              <Plus size={20} className="group-hover:scale-125 transition-transform shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  );
};

const OnboardStoreView = ({ accountAdminId, customerId, onComplete }: { accountAdminId?: string, customerId?: string, onComplete?: () => void }) => {
  const [formData, setFormData] = useState({
    storeName: '',
    email: '',
    location: '',
    password: '',
    confirmPassword: '',
    facebookPageName: '',
    facebookPageId: '',
    facebookPageAccessToken: '',
    instagramUsername: '',
    instagramBusinessId: '',
    adAccountId: '',
    metaAdsAccessToken: '',
    metaCurrency: 'USD'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!formData.storeName || !formData.email || !formData.location || !formData.password) {
      toast.error('Please fill in all required fields');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      // Use store name directly as username
      const username = formData.storeName.trim();

      const res = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username,
          password: formData.password,
          role: 'store',
          storeName: formData.storeName,
          email: formData.email,
          storeLocation: formData.location,
          controllerId: accountAdminId,
          customerId: customerId,
          socialCredentials: {
            facebookPageName: formData.facebookPageName.trim() || undefined,
            facebookPageId: formData.facebookPageId.trim() || undefined,
            facebookPageAccessToken: formData.facebookPageAccessToken.trim() || undefined,
            instagramUsername: formData.instagramUsername.trim() || undefined,
            instagramBusinessId: formData.instagramBusinessId.trim() || undefined,
            adAccountId: formData.adAccountId.trim() || undefined,
            metaAdsAccessToken: formData.metaAdsAccessToken.trim() || undefined,
            metaCurrency: formData.metaCurrency.trim().toUpperCase() || undefined,
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Store "${username}" created successfully!`);
        setFormData({ 
          storeName: '', email: '', location: '', password: '', confirmPassword: '',
          facebookPageName: '', facebookPageId: '', facebookPageAccessToken: '',
          instagramUsername: '', instagramBusinessId: '',
          adAccountId: '', metaAdsAccessToken: '', metaCurrency: 'USD'
        });
        if (onComplete) onComplete();
      } else {
        toast.error(data.message || 'Failed to create store');
      }
    } catch (err) {
      toast.error('An error occurred while creating store');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
  <div className="pb-12 max-w-[1000px]">
    <h1 className="text-3xl font-bold text-gray-900 mb-2">Onboard New Store</h1>
    <p className="text-gray-600 mb-8">Onboard your new store here</p>

    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-[#FF5722]">
          <Store size={20} />
        </div>
        <h2 className="text-xl font-bold text-gray-900">Store Information</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-8">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Store name <span className="text-red-500">*</span></label>
          <input type="text" value={formData.storeName} onChange={e => setFormData({...formData, storeName: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Email ID <span className="text-red-500">*</span></label>
          <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Location <span className="text-red-500">*</span></label>
          <input type="text" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Password <span className="text-red-500">*</span></label>
          <input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Confirm Password <span className="text-red-500">*</span></label>
          <input type="password" value={formData.confirmPassword} onChange={e => setFormData({...formData, confirmPassword: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>

        {/* Social Media Broadcasting Credentials */}
        <div className="md:col-span-2 pt-4 border-t border-gray-100">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-sm">
              🌐
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Social Media Broadcasting Accounts</h3>
              <p className="text-xs text-gray-500">Configure this store's Facebook Page & Instagram account for automated video & post publishing.</p>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Facebook Page Name</label>
          <input type="text" placeholder="e.g. Cento Store Downtown" value={formData.facebookPageName} onChange={e => setFormData({...formData, facebookPageName: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Facebook Page ID</label>
          <input type="text" placeholder="e.g. 102938475610293" value={formData.facebookPageId} onChange={e => setFormData({...formData, facebookPageId: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Facebook Page Access Token</label>
          <input type="password" placeholder="e.g. EAAB..." value={formData.facebookPageAccessToken} onChange={e => setFormData({...formData, facebookPageAccessToken: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 font-mono text-xs" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Instagram Business Account ID</label>
          <input type="text" placeholder="e.g. 17841400000000000" value={formData.instagramBusinessId} onChange={e => setFormData({...formData, instagramBusinessId: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Instagram Username / Handle</label>
          <input type="text" placeholder="e.g. @centostore_downtown" value={formData.instagramUsername} onChange={e => setFormData({...formData, instagramUsername: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Meta Ad Account ID (for Post Boosting)</label>
          <input type="text" placeholder="e.g. act_123456789012345" value={formData.adAccountId} onChange={e => setFormData({...formData, adAccountId: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 font-mono text-xs" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Meta Ads Currency</label>
          <input type="text" placeholder="e.g. USD, AUD, INR" value={formData.metaCurrency} onChange={e => setFormData({...formData, metaCurrency: e.target.value.toUpperCase()})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Meta Ads Access Token (Optional — falls back to Page Token)</label>
          <input type="password" placeholder="e.g. EAAB... (requires ads_management permission)" value={formData.metaAdsAccessToken} onChange={e => setFormData({...formData, metaAdsAccessToken: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 font-mono text-xs" />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button 
          onClick={handleSubmit} 
          disabled={isSubmitting}
          className="flex items-center gap-2 px-6 py-3 bg-[#FF5722] hover:bg-[#F4511E] text-white rounded-xl font-bold transition-all shadow-md shadow-[#FF5722]/20 disabled:bg-gray-300 disabled:shadow-none"
        >
          <Store size={18} />
          {isSubmitting ? "Onboarding..." : "Onboard Store"}
        </button>
        <button onClick={() => { if(onComplete) onComplete() }} className="px-6 py-3 bg-white hover:bg-gray-50 text-gray-600 rounded-xl font-bold border border-gray-200 transition-all">
          Cancel
        </button>
      </div>
    </div>
  </div>
  );
};

const AllStoresView = ({ setActiveView, setSelectedStore, accountAdminId, customerId, onEdit }: { setActiveView: (v: string) => void, setSelectedStore: (s: any) => void, accountAdminId?: string, customerId?: string, onEdit?: (s: any) => void }) => {
  const [stores, setStores] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchData = async () => {
    if (!accountAdminId) return;
    setLoading(true);
    try {
      const [uRes, aRes] = await Promise.all([
        fetch(`/api/user?controllerId=${accountAdminId}`),
        customerId ? fetch(`/api/assign-device?customerId=${customerId}`).then(r => r.json()) : Promise.resolve({ success: true, data: [] })
      ]);
      
      const uData = await uRes.json();
      const aData = aRes;

      if (uData.success && Array.isArray(uData.data)) {
        setStores(uData.data.filter((u: any) => u.role === "store"));
      }
      if (aData.success && Array.isArray(aData.data)) {
        setAssignments(aData.data);
      }
    } catch (err) {
      console.error("Failed to fetch data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [accountAdminId, customerId]);

  const handleDelete = async (storeId: string) => {
    if (!confirm("Are you sure you want to delete this store? All associated data will be lost.")) return;
    try {
      const res = await fetch(`/api/user?userId=${storeId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Store deleted successfully");
        fetchData();
      } else {
        toast.error(data.message || "Failed to delete store");
      }
    } catch (err) {
      toast.error("An error occurred");
    }
  };

  const uniqueLocations = Array.from(new Set(stores.map(s => s.storeLocation || s.location).filter(Boolean)));

  const filteredStores = stores.filter(store => {
    const matchesSearch = 
      (store.storeName || "").toLowerCase().includes(search.toLowerCase()) ||
      (store.username || "").toLowerCase().includes(search.toLowerCase()) ||
      (store.storeLocation || store.location || "").toLowerCase().includes(search.toLowerCase());
    
    const matchesLocation = locationFilter === "all" || (store.storeLocation || store.location) === locationFilter;
    
    const isConnected = assignments.some(a => (a.userId?._id || a.userId) === store._id);
    const matchesStatus = statusFilter === "all" || 
      (statusFilter === "connected" && isConnected) || 
      (statusFilter === "not_connected" && !isConnected);
      
    return matchesSearch && matchesLocation && matchesStatus;
  });

  return (
  <div className="pb-12">
    <h1 className="text-3xl font-bold text-gray-900 mb-1">View all Stores</h1>
    <p className="text-sm text-gray-500 mb-8">Onboard your new store here</p>
    
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-6 flex gap-4">
      <div className="flex-1 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        <input 
          type="text" 
          placeholder="Search stores by name, location, or contact..." 
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50"
        />
      </div>
      <select 
        value={locationFilter}
        onChange={e => setLocationFilter(e.target.value)}
        className="w-48 px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 bg-white text-gray-600"
      >
        <option value="all">All Locations</option>
        {uniqueLocations.map((loc: any) => (
          <option key={loc} value={loc}>{loc}</option>
        ))}
      </select>
      <select 
        value={statusFilter}
        onChange={e => setStatusFilter(e.target.value)}
        className="w-48 px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 bg-white text-gray-600"
      >
        <option value="all">All Status</option>
        <option value="connected">Device Connected</option>
        <option value="not_connected">No Device</option>
      </select>
    </div>

    {loading ? (
      <div className="flex justify-center p-8 text-gray-500">Loading stores...</div>
    ) : stores.length === 0 ? (
      <div className="bg-white border rounded-2xl p-12 flex flex-col items-center justify-center shadow-sm border-orange-200/50">
        <div className="w-16 h-16 bg-[#EBF5F6] rounded-2xl flex items-center justify-center text-[#FF5722] mb-4">
          <Store size={32} />
        </div>
        <h3 className="text-lg font-bold text-gray-900 mb-8">No stores available. Onboard one to begin!</h3>
        <button onClick={() => setActiveView("onboard_store")} className="px-6 py-3 bg-[#FF5722] text-white rounded-xl font-bold hover:bg-[#F4511E] transition-all flex items-center gap-2 shadow-md shadow-[#FF5722]/20">
          <Settings2 size={18} /> Onboard a store
        </button>
      </div>
    ) : (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {filteredStores.map((store) => (
        <div key={store._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col cursor-pointer transition-shadow hover:shadow-md" onClick={() => { setSelectedStore(store); setActiveView("store_detail"); }}>
          <div className="bg-[#1A454D] p-6 text-white relative">
            <div className="absolute top-4 right-4 bg-white/20 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">{store.status || 'Active'}</div>
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-[#FF5722] mb-4">
              <Store size={24} />
            </div>
            <h3 className="text-xl font-bold">{store.storeName || store.username || "Unnamed Store"}</h3>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(store._id);
                  toast.success("Store Account ID copied!");
                }}
                className="bg-black/30 hover:bg-black/50 text-white/90 font-mono text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors"
                title="Click to copy full Store Account ID"
              >
                <span className="text-white/50 text-[10px]">Account ID:</span>
                <span className="font-semibold">{store._id.substring(0, 10)}...</span>
                <span className="text-cyan-300 text-[10px]">Copy</span>
              </button>
              {store.socialCredentials?.facebookPageId && (
                <span className="bg-blue-600/80 text-white text-[11px] px-2.5 py-0.5 rounded-full font-medium" title={`FB Page: ${store.socialCredentials.facebookPageName || ''} (ID: ${store.socialCredentials.facebookPageId})`}>
                  📘 {store.socialCredentials.facebookPageName || 'FB Configured'}
                </span>
              )}
              {store.socialCredentials?.instagramBusinessId && (
                <span className="bg-pink-600/80 text-white text-[11px] px-2.5 py-0.5 rounded-full font-medium" title={`IG: ${store.socialCredentials.instagramUsername || ''} (ID: ${store.socialCredentials.instagramBusinessId})`}>
                  📸 {store.socialCredentials.instagramUsername || 'IG Configured'}
                </span>
              )}
              {(!store.socialCredentials?.facebookPageId && !store.socialCredentials?.instagramBusinessId) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit?.(store);
                  }}
                  className="bg-amber-500/30 hover:bg-amber-500/50 text-amber-200 border border-amber-400/30 text-[10px] px-2 py-0.5 rounded-full font-semibold transition-colors"
                >
                  + Add Social Credentials
                </button>
              )}
            </div>
          </div>
          <div className="p-6">
            <div className="space-y-3 mb-6 text-sm text-gray-600">
              <div className="flex items-start gap-3">
                <MapPin size={18} className="text-[#FF5722] shrink-0 mt-0.5" />
                <span>{store.storeLocation || store.location || "No Location provided"}</span>
              </div>
              <div className="flex items-center gap-3">
                <User size={18} className="text-gray-400 shrink-0" />
                <span>{store.primaryContactName || "Admin"}</span>
              </div>
              <div className="flex items-center gap-3">
                <HeadphonesIcon size={18} className="text-gray-400 shrink-0" />
                <span>{store.primaryPhone || "N/A"}</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail size={18} className="text-gray-400 shrink-0" />
                <span>{store.email || "No email provided"}</span>
              </div>
            </div>
            
            <div className="flex items-center justify-between mt-auto">
              <div className="flex items-center gap-2 text-xs font-medium text-gray-400">
                <Clock size={14} />
                <span>{new Date(store.createdAt).toLocaleDateString()}</span>
              </div>
                  <div className="flex items-center gap-4 text-[#00BCD4]">
                    <button
                      title="View Devices"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStore(store);
                        setActiveView("store_detail");
                      }}
                    >
                      <MonitorPlay size={18} className="text-cyan-500" />
                    </button>
                    <button
                      title="Edit"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit?.(store);
                      }}
                    >
                      <Edit size={18} className="text-orange-400" />
                    </button>
                    <button
                      title="Delete"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(store._id);
                      }}
                    >
                      <Trash2 size={18} className="text-red-400" />
                    </button>
                  </div>
            </div>
          </div>
        </div>
      ))}
    </div>
    )}
  </div>
  );
};

const StoreDetailView = ({ store, setActiveView, onEdit }: { store: any, setActiveView: (v:string)=>void, onEdit?: (s:any)=>void }) => {
  const [devices, setDevices] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [activeStoreTab, setActiveStoreTab] = useState<"devices" | "templates" | "media" | "social" | "offers_ads" | "announcements">("devices");

  const fetchDevices = async () => {
    if (!store?._id) return;
    try {
      const res = await fetch(`/api/assign-device?userId=${store._id}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setAssignments(data.data);
        setDevices(data.data.map((a: any) => ({ ...a.deviceId, assignmentId: a._id })));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDevices(); }, [store]);

  const handleRemove = async (deviceId: string) => {
    if (!confirm("Remove this device from the store?")) return;
    setRemovingId(deviceId);
    try {
      const res = await fetch('/api/assign-device', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, userId: store._id })
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Device removed");
        setDevices(prev => prev.filter(d => d._id !== deviceId));
      } else {
        toast.error(data.message || "Failed to remove");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading store details...</div>;

  const storeName = store?.storeName || store?.username || "Store";
  const storeAddr = store?.storeLocation || store?.location || "No address";

  return (
    <div className="pb-12">
      {/* Top Navigation & Edit Action */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <button 
          onClick={() => setActiveView("all_stores")} 
          className="flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-gray-900 bg-white border border-gray-200 px-4 py-2 rounded-xl hover:bg-gray-50 transition-all shadow-sm"
        >
          <ArrowRight className="rotate-180" size={16} />
          Back to All Stores
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          <button 
            onClick={() => setActiveStoreTab("social")} 
            className="flex items-center gap-2 text-sm font-bold text-cyan-800 bg-cyan-50 border border-cyan-200 hover:bg-cyan-100 px-4 py-2.5 rounded-xl transition-all shadow-sm"
          >
            <Clock size={16} />
            Schedule Social Post for {storeName}
          </button>
          <button 
            onClick={() => setActiveView("ai_video_templates")} 
            className="flex items-center gap-2 text-sm font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 px-4 py-2.5 rounded-xl transition-all shadow-sm"
          >
            <Film size={16} />
            Create Video from Template
          </button>
          <button 
            onClick={() => onEdit ? onEdit(store) : setActiveView("edit_store")} 
            className="flex items-center gap-2 text-sm font-bold text-white bg-[#FF5722] hover:bg-[#F4511E] px-4 py-2.5 rounded-xl transition-all shadow-md shadow-[#FF5722]/20"
          >
            <Edit size={16} />
            Edit Credentials
          </button>
        </div>
      </div>

      {/* Store Account & Credentials Card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center text-[#FF5722]">
              <Store size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{storeName}</h1>
              <div className="flex items-center gap-2 text-gray-500 text-xs mt-0.5">
                <MapPin size={14} className="text-[#FF5722]" />
                <span>{storeAddr}</span>
                <span>•</span>
                <span>Created: {new Date(store?.createdAt || Date.now()).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
          <button
            onClick={() => onEdit ? onEdit(store) : setActiveView("edit_store")}
            className="text-xs font-bold text-[#FF5722] hover:underline flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors"
          >
            <Edit size={13} /> Edit Credentials
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Store Account ID */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-xs font-bold text-gray-500 block mb-1">Store Account ID (User ID)</span>
            <div className="flex items-center justify-between gap-2 mt-1">
              <span className="font-mono text-xs font-bold text-gray-900 truncate" title={store?._id}>{store?._id}</span>
              <button
                type="button"
                onClick={() => { navigator.clipboard.writeText(store?._id || ""); toast.success("Store Account ID copied!"); }}
                className="text-xs text-cyan-600 hover:text-cyan-700 font-bold px-2 py-1 bg-cyan-50 rounded hover:bg-cyan-100 shrink-0 border border-cyan-200/60"
              >
                Copy
              </button>
            </div>
          </div>

          {/* Facebook Broadcasting */}
          <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-blue-900 flex items-center gap-1">📘 Facebook Page</span>
              {store?.socialCredentials?.facebookPageId ? (
                <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">Connected</span>
              ) : (
                <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-medium">Not set</span>
              )}
            </div>
            <p className="text-xs font-semibold text-gray-800 truncate">
              {store?.socialCredentials?.facebookPageName || "No Page Name"}
            </p>
            <p className="text-[11px] font-mono text-gray-500 truncate mt-0.5">
              ID: {store?.socialCredentials?.facebookPageId || "—"}
            </p>
          </div>

          {/* Instagram Broadcasting */}
          <div className="p-4 rounded-xl bg-pink-50/50 border border-pink-100">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-pink-900 flex items-center gap-1">📸 Instagram Account</span>
              {store?.socialCredentials?.instagramBusinessId ? (
                <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">Connected</span>
              ) : (
                <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-medium">Not set</span>
              )}
            </div>
            <p className="text-xs font-semibold text-gray-800 truncate">
              {store?.socialCredentials?.instagramUsername || "No Handle"}
            </p>
            <p className="text-[11px] font-mono text-gray-500 truncate mt-0.5">
              ID: {store?.socialCredentials?.instagramBusinessId || "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Store Navigation Tabs */}
      <div className="flex items-center gap-3 border-b border-gray-200 mb-6 pb-2">
        <button
          onClick={() => setActiveStoreTab("devices")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
            activeStoreTab === "devices"
              ? "bg-[#10353C] text-white shadow-md shadow-[#10353C]/20"
              : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
          }`}
        >
          <Monitor size={17} />
          Connected Devices ({devices.length})
        </button>
        <button
          onClick={() => setActiveStoreTab("media")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
            activeStoreTab === "media"
              ? "bg-[#10353C] text-white shadow-md shadow-[#10353C]/20"
              : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
          }`}
        >
          <FolderOpen size={17} />
          Store Video Library &amp; Posted Videos
        </button>
        <button
          onClick={() => setActiveStoreTab("social")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
            activeStoreTab === "social"
              ? "bg-[#10353C] text-white shadow-md shadow-[#10353C]/20"
              : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
          }`}
        >
          <Clock size={17} />
          Social Media Schedules &amp; Posts
        </button>
        <button
          onClick={() => setActiveStoreTab("offers_ads")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
            activeStoreTab === "offers_ads"
              ? "bg-[#FF5722] text-white shadow-md shadow-[#FF5722]/20"
              : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
          }`}
        >
          <Rocket size={17} />
          Offers &amp; Boost Ads
        </button>
        <button
          onClick={() => setActiveStoreTab("announcements")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
            activeStoreTab === "announcements"
              ? "bg-[#10353C] text-white shadow-md shadow-[#10353C]/20"
              : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
          }`}
        >
          <Volume2 size={17} />
          Announcement Settings
        </button>
      </div>

      {activeStoreTab === "announcements" ? (
        <StoreAnnouncementSettings storeUserId={store?._id} storeName={storeName} />
      ) : activeStoreTab === "media" ? (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="mb-4 pb-3 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Videos &amp; Media for {storeName}</h2>
              <p className="text-xs text-gray-500">All promotional videos, templates, and social broadcasting media</p>
            </div>
            <button
              onClick={() => setActiveStoreTab("social")}
              className="px-4 py-2 bg-cyan-600 text-white rounded-xl text-xs font-bold hover:bg-cyan-700 transition-all flex items-center gap-1.5"
            >
              <Clock size={14} /> Schedule Selected Media
            </button>
          </div>
          <MediaLibraryView storeUserId={store?._id} storeName={storeName} />
        </div>
      ) : activeStoreTab === "offers_ads" ? (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="mb-4 pb-3 border-b border-gray-100">
            <h2 className="text-xl font-bold text-gray-900">Offers, Meta Post IDs &amp; Boost Ads for {storeName}</h2>
            <p className="text-xs text-gray-500">View offer IDs, published Facebook/Instagram Meta post IDs, and boost ads directly</p>
          </div>
          <OffersAdsPanel mode="admin" userId={store?._id} userRole="store" storeName={storeName} defaultStoreId={store?._id} compact={true} />
        </div>
      ) : activeStoreTab === "social" ? (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="mb-4 pb-3 border-b border-gray-100">
            <h2 className="text-xl font-bold text-gray-900">Social Media Broadcasts for {storeName}</h2>
            <p className="text-xs text-gray-500">Scheduled promotions, instant broadcasts, live post status, and preview</p>
          </div>
          <SocialSchedulerView storeUserId={store?._id} storeName={storeName} onNavigate={setActiveView} />
        </div>
      ) : (
        <>
      <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
        <Monitor size={20} className="text-[#00BCD4]" />
        Connected Devices
      </h2>

      {devices.length === 0 ? (
        <div className="bg-white border rounded-2xl p-12 flex flex-col items-center justify-center shadow-sm border-orange-200/50 max-w-[800px]">
          <div className="w-16 h-16 bg-[#EBF5F6] rounded-2xl flex items-center justify-center text-[#FF5722] mb-4">
            <Monitor size={32} />
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-8">No devices connected</h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {devices.map((device: any) => {
            const isOnline = device.status === 'active' || device.status === 'online';
            const isVideo = (device.typeId?.name || '').toLowerCase().includes('video');
            const isAudio = (device.typeId?.name || '').toLowerCase().includes('audio');
            return (
              <div key={device._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                <div className="p-6 pb-4">
                  <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 bg-[#1A454D] rounded-xl flex items-center justify-center text-[#00BCD4] shadow-sm">
                      {isVideo ? <Monitor size={24} /> : isAudio ? <Volume2 size={24} /> : <MonitorSmartphone size={24} />}
                    </div>
                    <span className={`flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      isOnline ? 'text-green-600 bg-green-50' : 'text-red-500 bg-red-50'
                    }`}>
                      {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                      {isOnline ? 'online' : 'offline'}
                    </span>
                  </div>
                  <h3 className="font-bold text-gray-900 mb-4 text-lg line-clamp-1">{device.name}</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Type:</span>
                      <span className="font-medium text-gray-900">{device.typeId?.name || "Unknown"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">S/N:</span>
                      <span className="font-bold text-gray-900">{device.serialNumber || "—"}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-auto">
                  <button
                    onClick={() => handleRemove(device._id)}
                    disabled={removingId === device._id}
                    className="w-full py-3 bg-[#1A454D] text-white text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-60"
                  >
                    {removingId === device._id ? "Removing…" : "Remove device"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        onClick={() => setActiveView("connect_devices")}
        className="px-6 py-3 bg-[#FF5722] text-white rounded-xl font-bold hover:bg-[#F4511E] transition-all flex items-center gap-2 shadow-md shadow-[#FF5722]/20"
      >
        <Settings2 size={18} /> Connect devices
      </button>
        </>
      )}
    </div>
  );
};


const AssignDeviceView = ({ customerId, accountAdminId }: { customerId?: string, accountAdminId?: string }) => {
  const [stores, setStores] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [selectedStore, setSelectedStore] = useState('');
  const [selectedDevices, setSelectedDevices] = useState<string[]>([]);
  const [isAssigning, setIsAssigning] = useState(false);

  const fetchData = useCallback(() => {
    if (!customerId || !accountAdminId) return;
    Promise.all([
      fetch(`/api/user?controllerId=${accountAdminId}`).then(r => r.json()),
      fetch(`/api/devices?customerId=${customerId}`).then(r => r.json()),
      fetch(`/api/assign-device?customerId=${customerId}`).then(r => r.json()).catch(() => ({ success: true, data: [] }))
    ]).then(([uData, dData, aData]) => {
      if (uData.success && Array.isArray(uData.data)) {
        setStores(uData.data.filter((u:any) => u.role === 'store'));
      }
      if (Array.isArray(dData)) {
        const assignments = aData.data || aData.assignments || [];
        const assignedDeviceIds = new Set(assignments.map((a: any) => a.deviceId?._id || a.deviceId));
        const unassignedDevices = dData.filter(d => !assignedDeviceIds.has(d._id));
        setDevices(unassignedDevices);
      }
    });
  }, [customerId, accountAdminId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleDevice = (id: string) => {
    setSelectedDevices(prev => 
      prev.includes(id) ? [] : [id]
    );
  };

  const handleAssign = async () => {
    if (!selectedStore || selectedDevices.length === 0 || !accountAdminId) {
      toast.error("Please select a store and at least one device");
      return;
    }
    setIsAssigning(true);
    const loadingToast = toast.loading("Assigning devices...");
    try {
      for (const deviceId of selectedDevices) {
        const res = await fetch('/api/assign-device', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: selectedStore,
            deviceId,
            assignedBy: accountAdminId
          })
        });
        const data = await res.json();
        if (!data.success) {
           toast.error(`Failed to assign device: ${data.message}`);
        }
      }
      toast.success("Assignment complete", { id: loadingToast });
      setSelectedStore('');
      setSelectedDevices([]);
      fetchData(); // Refresh the list to remove assigned devices
    } catch (err) {
      toast.error("An error occurred during assignment", { id: loadingToast });
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="pb-12 max-w-[800px]">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Connect new devices</h1>
      <p className="text-gray-600 mb-8">connect your stores to begin</p>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-[#FF5722]">
            <Monitor size={20} />
          </div>
          <h2 className="text-xl font-bold text-gray-900">Select store and devices</h2>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Select store <span className="text-red-500">*</span></label>
            <select 
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
              className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 bg-white"
            >
              <option value="">-- Choose a store --</option>
              {stores.map((s:any) => (
                <option key={s._id} value={s._id}>{s.storeName || s.username || 'Store'}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-4 flex justify-between">
              <span>Select devices <span className="text-red-500">*</span></span>
              <ChevronDown size={16} className="text-gray-400" />
            </label>
            <div className="space-y-3">
              {devices.length === 0 ? (
                <p className="text-gray-500 text-sm">No devices available.</p>
              ) : (
                devices.map((device:any) => {
                  const isSelected = selectedDevices.includes(device._id);
                  const isVideo = (device.typeId?.name || '').toLowerCase().includes('video');
                  const isAudio = (device.typeId?.name || '').toLowerCase().includes('audio');
                  return (
                    <div 
                      key={device._id} 
                      onClick={() => toggleDevice(device._id)}
                      className={`border-2 rounded-xl p-4 flex items-center justify-between cursor-pointer transition-colors ${isSelected ? 'border-[#FF5722] bg-orange-50/10' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isSelected ? 'bg-orange-50 text-[#FF5722]' : 'bg-[#EBF5F6] text-[#00BCD4]'}`}>
                          {isVideo ? <Monitor size={20} /> : isAudio ? <Volume2 size={20} /> : <MonitorSmartphone size={20} />}
                        </div>
                        <div>
                          <h4 className="font-bold text-gray-900">{device.name}</h4>
                          <p className="text-xs text-gray-500">{device.serialNumber}</p>
                        </div>
                      </div>
                      <div className={`w-6 h-6 rounded-full bg-white ${isSelected ? 'border-[6px] border-[#FF5722]' : 'border-2 border-gray-200'}`}></div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 mt-8 pt-6 border-t border-gray-100">
          <button 
            disabled={isAssigning || !selectedStore || selectedDevices.length === 0}
            onClick={handleAssign}
            className="flex items-center gap-2 px-6 py-3 bg-[#FF5722] hover:bg-[#F4511E] text-white rounded-xl font-bold transition-all shadow-md shadow-[#FF5722]/20 disabled:bg-gray-300 disabled:shadow-none"
          >
            <Settings2 size={18} />
            {isAssigning ? "Connecting..." : "Connect device to store"}
          </button>
          <button 
            onClick={() => { setSelectedStore(''); setSelectedDevices([]); }}
            className="px-6 py-3 bg-white hover:bg-gray-50 text-gray-600 rounded-xl font-bold border border-gray-200 transition-all"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

const AllDevicesView = ({ customerId, setActiveView }: { customerId?: string, setActiveView?: (v: string) => void }) => {
  const [devices, setDevices] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [disconnecting, setDisconnecting] = useState<string | null>(null);

  const fetchDevices = async () => {
    if (!customerId) return;
    setIsLoading(true);
    try {
      // Fetch all devices for customer
      const [devRes, assignRes] = await Promise.all([
        fetch(`/api/devices?customerId=${customerId}`).then(r => r.json()),
        fetch(`/api/assign-device?customerId=${customerId}`).then(r => r.json()).catch(() => ({ data: [] }))
      ]);
      const allDevices = Array.isArray(devRes) ? devRes : [];
      const allAssignments = assignRes.data || assignRes.assignments || [];
      setDevices(allDevices);
      setAssignments(allAssignments);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchDevices(); }, [customerId]);

  const getAssignment = (deviceId: string) =>
    assignments.find((a: any) => a.deviceId?._id === deviceId || a.deviceId === deviceId);

  const handleDisconnect = async (deviceId: string) => {
    const assignment = getAssignment(deviceId);
    if (!assignment) { toast.error("No assignment found"); return; }
    if (!confirm("Disconnect this device from its store?")) return;
    setDisconnecting(deviceId);
    try {
      const res = await fetch('/api/assign-device', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, userId: assignment.userId || assignment.storeId })
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Device disconnected");
        await fetchDevices();
      } else {
        toast.error(data.message || "Failed");
      }
    } catch { toast.error("Network error"); }
    finally { setDisconnecting(null); }
  };

  const filtered = devices.filter(d => {
    const assignment = getAssignment(d._id);
    const isConnected = !!assignment;
    const matchStatus = !statusFilter
      ? true
      : statusFilter === "online" ? (d.status === "active" || d.status === "online")
      : statusFilter === "offline" ? (d.status !== "active" && d.status !== "online")
      : statusFilter === "unmapped" ? !isConnected
      : true;
    const matchType = !typeFilter ? true : (d.typeId?.name || "").toLowerCase().includes(typeFilter.toLowerCase());
    return matchStatus && matchType;
  });

  return (
    <div className="pb-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-1">All devices</h1>
      <p className="text-sm text-gray-500 mb-8">Here you can manage all devices</p>

      {/* Stats + Filters Row */}
      <div className="flex gap-6 mb-8 items-stretch">
        {/* Total card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex items-center gap-5 min-w-[220px]">
          <div className="w-12 h-12 bg-[#EBF5F6] rounded-xl flex items-center justify-center text-[#FF5722]">
            <Monitor size={24} />
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-1">Total devices</p>
            <p className="text-4xl font-bold text-[#0E3B43]">{isLoading ? "–" : devices.length}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex items-center gap-4 flex-1">
          <span className="text-sm font-semibold text-gray-500 whitespace-nowrap">Filter by</span>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="flex-1 p-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 bg-white text-sm"
          >
            <option value="">Status</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
            <option value="unmapped">Unmapped</option>
          </select>
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="flex-1 p-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 bg-white text-sm"
          >
            <option value="">Device type</option>
            <option value="video">Video</option>
            <option value="audio">Audio</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-gray-400">Loading devices…</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <Monitor size={48} className="text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">No Devices Found</h3>
          <p className="text-gray-500 mb-6">Try adjusting your filters or connect new devices.</p>
          {setActiveView && (
            <button onClick={() => setActiveView("connect_devices")} className="px-6 py-3 bg-[#FF5722] hover:bg-[#F4511E] text-white rounded-xl font-bold transition-all shadow-md shadow-[#FF5722]/20">
              Connect new device
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((device: any) => {
            const assignment = getAssignment(device._id);
            const isConnected = !!assignment;
            const isOnline = device.status === 'active' || device.status === 'online';
            const isVideo = (device.typeId?.name || '').toLowerCase().includes('video');
            const isAudio = (device.typeId?.name || '').toLowerCase().includes('audio');
            const store = assignment?.userId; // populated with storeName, username
            return (
              <div key={device._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                <div className="p-6 pb-4">
                  <div className="flex justify-between items-start mb-5">
                    <div className="w-12 h-12 bg-[#1A454D] rounded-xl flex items-center justify-center text-[#00BCD4] shadow-sm">
                      {isVideo ? <Monitor size={24} /> : isAudio ? <Volume2 size={24} /> : <MonitorSmartphone size={24} />}
                    </div>
                    {!isConnected ? (
                      <span className="flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full text-orange-500 bg-orange-50">
                        📍 Unmapped
                      </span>
                    ) : (
                      <span className={`flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                        isOnline ? 'text-green-600 bg-green-50' : 'text-red-500 bg-red-50'
                      }`}>
                        {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                        {isOnline ? 'online' : 'offline'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-gray-900 mb-4 text-base line-clamp-1">{device.name}</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Type:</span>
                      <span className="font-medium text-gray-900">{device.typeId?.name || "Unknown"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">S/N:</span>
                      <span className="font-bold text-gray-900 text-xs">{device.serialNumber || "—"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Customer:</span>
                      <span className="font-medium text-gray-900">{store?.storeName || store?.username || (isConnected ? "Assigned" : "None")}</span>
                    </div>
                  </div>
                </div>
                {/* Action buttons */}
                <div className="mt-auto border-t border-gray-100">
                  <div className="flex divide-x divide-gray-100">
                    <button className="flex-1 py-3 text-sm font-semibold text-[#00BCD4] hover:bg-[#EBF5F6] transition-colors">
                      Edit
                    </button>
                    {!isConnected ? (
                      <button
                        onClick={() => setActiveView && setActiveView("connect_devices")}
                        className="flex-1 py-3 text-sm font-semibold text-[#FF5722] hover:bg-orange-50 transition-colors"
                      >
                        Connect
                      </button>
                    ) : (
                      <button
                        onClick={() => handleDisconnect(device._id)}
                        disabled={disconnecting === device._id}
                        className="flex-1 py-3 text-sm font-semibold text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
                      >
                        {disconnecting === device._id ? "…" : "Disconnect"}
                      </button>
                    )}

                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};


const OnboardUserView = ({ accountAdminId, customerId, onComplete }: { accountAdminId?: string, customerId?: string, onComplete?: () => void }) => {
  const [stores, setStores] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    hasAllStoreAccess: false,
    assignedStoreIds: [] as string[]
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  useEffect(() => {
    if (!accountAdminId) return;
    const fetchStores = async () => {
      try {
        const res = await fetch(`/api/user?controllerId=${accountAdminId}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setStores(data.data.filter((u:any) => u.role === 'store'));
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchStores();
  }, [accountAdminId]);

  const handleSubmit = async () => {
    if (!formData.username || !formData.email || !formData.password) {
      toast.error('Please fill in required fields');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (!formData.hasAllStoreAccess && formData.assignedStoreIds.length === 0) {
      toast.error('Please select at least one store or give all store access');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          role: 'account_marketing',
          controllerId: accountAdminId,
          customerId: customerId,
          hasAllStoreAccess: formData.hasAllStoreAccess,
          assignedStoreIds: formData.hasAllStoreAccess ? [] : formData.assignedStoreIds
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Central Marketing User created!');
        if (onComplete) onComplete();
      } else {
        toast.error(data.message || 'Error creating user');
      }
    } catch (err) {
      toast.error('Failed to create user');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pb-12 max-w-[1000px]">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Onboard Central Marketing User</h1>
      <p className="text-gray-600 mb-8">Onboard your new central marketing user here</p>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-[#EBF5F6] flex items-center justify-center text-[#FF5722]">
            <User size={20} />
          </div>
          <h2 className="text-xl font-bold text-gray-900">User Information</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-8">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Username <span className="text-red-500">*</span></label>
            <input type="text" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Email ID <span className="text-red-500">*</span></label>
            <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Password <span className="text-red-500">*</span></label>
            <input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Confirm Password <span className="text-red-500">*</span></label>
            <input type="password" value={formData.confirmPassword} onChange={e => setFormData({...formData, confirmPassword: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-3">Give access to all stores <span className="text-red-500">*</span></label>
            <div className="flex items-center gap-6">
              <label onClick={() => setFormData({...formData, hasAllStoreAccess: true, assignedStoreIds: []})} className="flex items-center gap-2 cursor-pointer">
                <div className={`w-4 h-4 rounded-full ${formData.hasAllStoreAccess ? 'border-[5px] border-[#FF5722]' : 'border-2 border-gray-300'}`}></div>
                <span className="text-sm font-medium">Yes</span>
              </label>
              <label onClick={() => setFormData({...formData, hasAllStoreAccess: false})} className="flex items-center gap-2 cursor-pointer">
                <div className={`w-4 h-4 rounded-full ${!formData.hasAllStoreAccess ? 'border-[5px] border-[#FF5722]' : 'border-2 border-gray-300'}`}></div>
                <span className="text-sm font-medium">No</span>
              </label>
            </div>
          </div>
          {!formData.hasAllStoreAccess && (
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Select stores <span className="text-red-500">*</span></label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {stores.map((s:any) => {
                  const isChecked = formData.assignedStoreIds.includes(s._id);
                  return (
                    <label key={s._id} className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${isChecked ? 'border-[#FF5722] bg-orange-50/20' : 'border-gray-100 hover:border-gray-200 bg-gray-50/30'}`}>
                      <input 
                        type="checkbox" 
                        className="w-4 h-4 rounded text-[#FF5722] focus:ring-[#FF5722]"
                        checked={isChecked}
                        onChange={() => {
                          const newIds = isChecked 
                            ? formData.assignedStoreIds.filter(id => id !== s._id)
                            : [...formData.assignedStoreIds, s._id];
                          setFormData({...formData, assignedStoreIds: newIds});
                        }}
                      />
                      <span className="text-sm font-medium text-gray-700">{s.storeName || s.username}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-gray-100 pt-6">
          <button disabled={isSubmitting} onClick={handleSubmit} className="flex items-center gap-2 px-6 py-3 bg-[#FF5722] hover:bg-[#F4511E] text-white rounded-xl font-bold transition-all shadow-md shadow-[#FF5722]/20 disabled:bg-gray-300 disabled:shadow-none">
            <User size={18} />
            {isSubmitting ? "Onboarding..." : "Onboard user"}
          </button>
          <button onClick={() => { if(onComplete) onComplete() }} className="px-6 py-3 bg-[#F4F7F8] hover:bg-gray-100 text-gray-700 rounded-xl font-bold transition-all">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

const EditUserView = ({ user, accountAdminId, customerId, onComplete }: { user: any, accountAdminId?: string, customerId?: string, onComplete?: () => void }) => {
  const [stores, setStores] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    password: '',
    confirmPassword: '',
    hasAllStoreAccess: user?.hasAllStoreAccess || false,
    assignedStoreIds: user?.assignedStoreIds || (user?.assignedStoreId ? [user.assignedStoreId] : []) as string[]
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  useEffect(() => {
    if (!accountAdminId) return;
    const fetchStores = async () => {
      try {
        const res = await fetch(`/api/user?controllerId=${accountAdminId}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setStores(data.data.filter((u:any) => u.role === 'store'));
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchStores();
  }, [accountAdminId]);

  const handleSubmit = async () => {
    if (!formData.username || !formData.email) {
      toast.error('Username and Email are required');
      return;
    }
    if (formData.password && formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      const body: any = {
        username: formData.username,
        email: formData.email,
        hasAllStoreAccess: formData.hasAllStoreAccess,
        assignedStoreIds: formData.hasAllStoreAccess ? [] : formData.assignedStoreIds
      };
      
      if (formData.password) {
        body.password = formData.password;
      }

      const res = await fetch(`/api/user?userId=${user._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (data.success) {
        toast.success('User updated successfully!');
        if (onComplete) onComplete();
      } else {
        toast.error(data.message || 'Error updating user');
      }
    } catch (err) {
      toast.error('Failed to update user');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pb-12 max-w-[1000px]">
      <div className="flex items-center gap-4 mb-2">
        <button onClick={() => onComplete && onComplete()} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
          <ArrowRight className="rotate-180" size={20} />
        </button>
        <h1 className="text-3xl font-bold text-gray-900">Edit Central Marketing User</h1>
      </div>
      <p className="text-gray-600 mb-8 ml-12">Update detail for {user.username}</p>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-[#EBF5F6] flex items-center justify-center text-[#FF5722]">
            <User size={20} />
          </div>
          <h2 className="text-xl font-bold text-gray-900">User Information</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-8">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Username <span className="text-red-500">*</span></label>
            <input type="text" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Email ID <span className="text-red-500">*</span></label>
            <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          
          <div className="md:col-span-2">
            <div className="p-4 bg-orange-50/50 rounded-xl border border-orange-100 mb-4">
              <p className="text-sm text-orange-800 font-medium flex items-center gap-2">
                <AlertTriangle size={16} /> Leave password fields blank to keep current password.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">New Password</label>
            <input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Confirm New Password</label>
            <input type="password" value={formData.confirmPassword} onChange={e => setFormData({...formData, confirmPassword: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-3">Give access to all stores <span className="text-red-500">*</span></label>
            <div className="flex items-center gap-6">
              <label onClick={() => setFormData({...formData, hasAllStoreAccess: true, assignedStoreIds: []})} className="flex items-center gap-2 cursor-pointer">
                <div className={`w-4 h-4 rounded-full ${formData.hasAllStoreAccess ? 'border-[5px] border-[#FF5722]' : 'border-2 border-gray-300'}`}></div>
                <span className="text-sm font-medium">Yes</span>
              </label>
              <label onClick={() => setFormData({...formData, hasAllStoreAccess: false})} className="flex items-center gap-2 cursor-pointer">
                <div className={`w-4 h-4 rounded-full ${!formData.hasAllStoreAccess ? 'border-[5px] border-[#FF5722]' : 'border-2 border-gray-300'}`}></div>
                <span className="text-sm font-medium">No</span>
              </label>
            </div>
          </div>
          {!formData.hasAllStoreAccess && (
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Select stores <span className="text-red-500">*</span></label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {stores.map((s:any) => {
                  const isChecked = formData.assignedStoreIds.includes(s._id);
                  return (
                    <label key={s._id} className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${isChecked ? 'border-[#FF5722] bg-orange-50/20' : 'border-gray-100 hover:border-gray-200 bg-gray-50/30'}`}>
                      <input 
                        type="checkbox" 
                        className="w-4 h-4 rounded text-[#FF5722] focus:ring-[#FF5722]"
                        checked={isChecked}
                        onChange={() => {
                          const newIds = isChecked 
                            ? formData.assignedStoreIds.filter((id: string) => id !== s._id)
                            : [...formData.assignedStoreIds, s._id];
                          setFormData({...formData, assignedStoreIds: newIds});
                        }}
                      />
                      <span className="text-sm font-medium text-gray-700">{s.storeName || s.username}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-gray-100 pt-6">
          <button disabled={isSubmitting} onClick={handleSubmit} className="flex items-center gap-2 px-6 py-3 bg-[#FF5722] hover:bg-[#F4511E] text-white rounded-xl font-bold transition-all shadow-md shadow-[#FF5722]/20 disabled:bg-gray-300 disabled:shadow-none">
            <Save size={18} />
            {isSubmitting ? "Updating..." : "Save Changes"}
          </button>
          <button onClick={() => { if(onComplete) onComplete() }} className="px-6 py-3 bg-[#F4F7F8] hover:bg-gray-100 text-gray-700 rounded-xl font-bold transition-all">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

const EditStoreView = ({ store, accountAdminId, customerId, onComplete }: { store: any, accountAdminId?: string, customerId?: string, onComplete?: () => void }) => {
  const [formData, setFormData] = useState({
    storeName: store?.storeName || '',
    email: store?.email || '',
    location: store?.storeLocation || store?.location || '',
    password: '',
    confirmPassword: '',
    facebookPageName: store?.socialCredentials?.facebookPageName || '',
    facebookPageId: store?.socialCredentials?.facebookPageId || '',
    facebookPageAccessToken: store?.socialCredentials?.facebookPageAccessToken || '',
    instagramUsername: store?.socialCredentials?.instagramUsername || '',
    instagramBusinessId: store?.socialCredentials?.instagramBusinessId || '',
    adAccountId: store?.socialCredentials?.adAccountId || '',
    metaAdsAccessToken: store?.socialCredentials?.metaAdsAccessToken || '',
    metaCurrency: store?.socialCredentials?.metaCurrency || 'USD'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!formData.storeName || !formData.email || !formData.location) {
      toast.error('Store name, email and location are required');
      return;
    }
    if (formData.password && formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      const body: any = {
        storeName: formData.storeName,
        email: formData.email,
        storeLocation: formData.location,
        username: formData.storeName, // Keep username synced with store name
        socialCredentials: {
          facebookPageName: formData.facebookPageName.trim() || undefined,
          facebookPageId: formData.facebookPageId.trim() || undefined,
          facebookPageAccessToken: formData.facebookPageAccessToken.trim() || undefined,
          instagramUsername: formData.instagramUsername.trim() || undefined,
          instagramBusinessId: formData.instagramBusinessId.trim() || undefined,
          adAccountId: formData.adAccountId.trim() || undefined,
          metaAdsAccessToken: formData.metaAdsAccessToken.trim() || undefined,
          metaCurrency: formData.metaCurrency.trim().toUpperCase() || undefined,
        }
      };
      if (formData.password) body.password = formData.password;

      const res = await fetch(`/api/user?userId=${store._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Store "${formData.storeName}" updated successfully!`);
        if (onComplete) onComplete();
      } else {
        toast.error(data.message || 'Failed to update store');
      }
    } catch (err) {
      toast.error('An error occurred while updating store');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pb-12 max-w-[1000px]">
      <div className="flex items-center gap-4 mb-2">
        <button onClick={() => onComplete && onComplete()} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
          <ArrowRight className="rotate-180" size={20} />
        </button>
        <h1 className="text-3xl font-bold text-gray-900">Edit Store</h1>
      </div>
      <p className="text-gray-600 mb-8 ml-12">Update detail for {store.storeName || store.username}</p>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-[#FF5722]">
            <Store size={20} />
          </div>
          <h2 className="text-xl font-bold text-gray-900">Store Information</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-8">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Store name <span className="text-red-500">*</span></label>
            <input type="text" value={formData.storeName} onChange={e => setFormData({...formData, storeName: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Email ID <span className="text-red-500">*</span></label>
            <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Location <span className="text-red-500">*</span></label>
            <input type="text" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          
          <div className="md:col-span-2">
            <div className="p-4 bg-orange-50/50 rounded-xl border border-orange-100 mb-4">
              <p className="text-sm text-orange-800 font-medium flex items-center gap-2">
                <AlertTriangle size={16} /> Leave password fields blank to keep current password.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">New Password</label>
            <input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Confirm New Password</label>
            <input type="password" value={formData.confirmPassword} onChange={e => setFormData({...formData, confirmPassword: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>

          {/* Social Media Broadcasting Credentials */}
          <div className="md:col-span-2 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-sm">
                🌐
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Social Media Broadcasting Accounts</h3>
                <p className="text-xs text-gray-500">Edit this store's Facebook Page & Instagram account for automated video & post publishing.</p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Facebook Page Name</label>
            <input type="text" placeholder="e.g. Cento Store Downtown" value={formData.facebookPageName} onChange={e => setFormData({...formData, facebookPageName: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Facebook Page ID</label>
            <input type="text" placeholder="e.g. 102938475610293" value={formData.facebookPageId} onChange={e => setFormData({...formData, facebookPageId: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Facebook Page Access Token</label>
            <input type="password" placeholder="e.g. EAAB..." value={formData.facebookPageAccessToken} onChange={e => setFormData({...formData, facebookPageAccessToken: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 font-mono text-xs" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Instagram Business Account ID</label>
            <input type="text" placeholder="e.g. 17841400000000000" value={formData.instagramBusinessId} onChange={e => setFormData({...formData, instagramBusinessId: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Instagram Username / Handle</label>
            <input type="text" placeholder="e.g. @centostore_downtown" value={formData.instagramUsername} onChange={e => setFormData({...formData, instagramUsername: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Meta Ad Account ID (for Post Boosting)</label>
            <input type="text" placeholder="e.g. act_123456789012345" value={formData.adAccountId} onChange={e => setFormData({...formData, adAccountId: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 font-mono text-xs" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Meta Ads Currency</label>
            <input type="text" placeholder="e.g. USD, AUD, INR" value={formData.metaCurrency} onChange={e => setFormData({...formData, metaCurrency: e.target.value.toUpperCase()})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Meta Ads Access Token (Optional — falls back to Page Token)</label>
            <input type="password" placeholder="e.g. EAAB... (requires ads_management permission)" value={formData.metaAdsAccessToken} onChange={e => setFormData({...formData, metaAdsAccessToken: e.target.value})} className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 font-mono text-xs" />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={handleSubmit} 
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-3 bg-[#FF5722] hover:bg-[#F4511E] text-white rounded-xl font-bold transition-all shadow-md shadow-[#FF5722]/20 disabled:bg-gray-300 disabled:shadow-none"
          >
            <Save size={18} />
            {isSubmitting ? "Saving..." : "Save Changes"}
          </button>
          <button onClick={() => { if(onComplete) onComplete() }} className="px-6 py-3 bg-white hover:bg-gray-50 text-gray-600 rounded-xl font-bold border border-gray-200 transition-all">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

const ViewUsersView = ({ accountAdminId, onEdit }: { accountAdminId?: string, onEdit?: (u: any) => void }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    if (!accountAdminId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/user?controllerId=${accountAdminId}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setUsers(data.data.filter((u: any) => u.role === "account_marketing"));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [accountAdminId]);

  const handleDelete = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user?")) return;
    try {
      const res = await fetch(`/api/user?userId=${userId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        toast.success("User deleted successfully");
        fetchUsers();
      } else {
        toast.error(data.message || "Failed to delete user");
      }
    } catch (err) {
      toast.error("An error occurred");
    }
  };

  return (
    <div className="pb-12 max-w-[1200px]">
      <h1 className="text-3xl font-bold text-gray-900 mb-1">Central Marketing User</h1>
      <p className="text-sm text-gray-500 mb-8">List of all your central marketing user</p>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#EBF5F6] flex items-center justify-center text-[#FF5722]">
            <Users size={24} />
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-1">Total central marketing users</p>
            <p className="text-3xl font-bold text-[#0E3B43]">{loading ? "-" : users.length}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6 flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="Search by username, name, or location..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50"
          />
        </div>
        <select className="w-48 px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 bg-white">
          <option>No of stores</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="bg-[#0E3B43] px-6 py-4">
          <h3 className="text-white font-bold">User List</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-xs font-bold text-gray-900 uppercase">
                <th className="px-6 py-4">CENTRAL MARKETING USER</th>
                <th className="px-6 py-4">NO OF STORES</th>
                <th className="px-6 py-4 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="text-sm font-medium">
              {users.map((u) => (
                <tr key={u._id} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td className="px-6 py-6 text-gray-800">{u.username}</td>
                  <td className="px-6 py-6 text-gray-800">
                    {u.hasAllStoreAccess ? "All Stores" : (u.assignedStoreIds?.length || (u.assignedStoreId ? "1" : "0"))}
                  </td>
                  <td className="px-6 py-6 flex items-center justify-end gap-4">
                    <button
                      onClick={() => onEdit?.(u)}
                      className="text-[#00BCD4] hover:text-[#00ACC1]"
                      title="Edit"
                    >
                      <Edit size={18} />
                    </button>
                    <button
                      onClick={() => handleDelete(u._id)}
                      className="text-red-500 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && !loading && (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-gray-500">
                    No central marketing users found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
          <span>
            Showing {users.length} of {users.length} central marketing user
          </span>
          <div className="flex gap-2">
            <button className="px-4 py-2 border border-gray-200 rounded-lg bg-white hover:bg-gray-50">
              Previous
            </button>
            <button className="px-4 py-2 border border-gray-200 rounded-lg bg-white hover:bg-gray-50">
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ProfileView = ({ userData }: { userData: any }) => {
  const [customer, setCustomer] = useState<any>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwords, setPasswords] = useState({ new: '', confirm: '' });
  const [submitting, setSubmitting] = useState(false);
  
  useEffect(() => {
    if (!userData?.customerId) return;
    const fetchCustomer = async () => {
      try {
        const res = await fetch(`/api/customers?customerId=${userData.customerId}`);
        const data = await res.json();
        if (data.success && data.customers && data.customers.length > 0) {
          setCustomer(data.customers[0]);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchCustomer();
  }, [userData]);

  const handlePasswordChange = async () => {
    if (!passwords.new || !passwords.confirm) {
      toast.error("Please fill in all password fields");
      return;
    }
    if (passwords.new !== passwords.confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/user?userId=${userData._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwords.new })
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Password updated successfully");
        setIsChangingPassword(false);
        setPasswords({ new: '', confirm: '' });
      } else {
        toast.error(data.message || "Failed to update password");
      }
    } catch (err) {
      toast.error("An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const userName = userData?.operatorName || userData?.username || "Admin";
  const userInitials = userName.charAt(0).toUpperCase();

  return (
  <div className="pb-12 max-w-[1000px]">
    <h1 className="text-3xl font-bold text-gray-900 mb-1">Profile</h1>
    <p className="text-sm text-gray-500 mb-8">Manage your account information and settings</p>
    
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-6">
      <div className="h-32 bg-[#1A454D]"></div>
      <div className="px-8 pb-8 flex items-end gap-6 -mt-12">
        <div className="w-28 h-28 rounded-2xl bg-[#FF5722] text-white flex items-center justify-center text-5xl font-bold border-4 border-white shadow-sm shrink-0 uppercase">
          {userInitials}
        </div>
        <div className="mb-2">
          <h2 className="text-2xl font-bold text-gray-900 mb-1">{userName}</h2>
          <p className="text-gray-500">{userData?.email || "No email provided"}</p>
        </div>
      </div>
    </div>
    
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
       <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
         <div className="flex items-center gap-3 mb-6 text-blue-500">
           <div className="p-2 bg-blue-50 rounded-lg"><User size={20} /></div>
           <h3 className="font-bold text-gray-900">Personal Information</h3>
         </div>
         <div className="space-y-4">
            <div>
             <p className="text-xs text-gray-400 mb-1">Full Name</p>
             <p className="font-semibold text-gray-900">{userName}</p>
           </div>
           <div>
             <p className="text-xs text-gray-400 mb-1">Phone number</p>
             <p className="font-semibold text-gray-900">{userData?.phone || "N/A"}</p>
           </div>
           <div>
             <p className="text-xs text-gray-400 mb-1">Email Address</p>
             <p className="font-semibold text-gray-900">{userData?.email || "N/A"}</p>
           </div>
         </div>
       </div>

       <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
         <div className="flex items-center gap-3 mb-6 text-emerald-500">
           <div className="p-2 bg-emerald-50 rounded-lg"><ShieldCheck size={20} /></div>
           <h3 className="font-bold text-gray-900">Access Level</h3>
         </div>
         <div className="space-y-4">
           <div>
             <p className="text-xs text-gray-400 mb-2">Role</p>
             <span className="px-3 py-1 bg-[#EBF7F8] text-[#00BCD4] font-bold text-xs rounded-full tracking-wider">Account Admin</span>
           </div>
           <div>
             <p className="text-xs text-gray-400 mb-1">Description</p>
             <p className="text-gray-900 text-sm leading-relaxed">Manage customer accounts - Create account users, map devices to accounts</p>
           </div>
         </div>
       </div>

       <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
         <div className="flex items-center gap-3 mb-6 text-fuchsia-500">
           <div className="p-2 bg-fuchsia-50 rounded-lg"><Building2 size={20} /></div>
           <h3 className="font-bold text-gray-900">Organization</h3>
         </div>
         <div className="space-y-4">
           <div>
             <p className="text-xs text-gray-400 mb-1">Company Name</p>
             <p className="font-semibold text-gray-900">{customer?.organizationName || userData?.companyName || userData?.storeName || "TechResell Australia"}</p>
           </div>
           <div>
             <p className="text-xs text-gray-400 mb-1">Location</p>
             <p className="font-semibold text-gray-900 flex items-center gap-1.5"><MapPin size={16} className="text-gray-400" /> {customer?.city || userData?.location || userData?.storeLocation || "Victoria, Australia"}</p>
           </div>
         </div>
       </div>

       <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
         <div className="flex items-center gap-3 mb-6 text-orange-500">
           <div className="p-2 bg-orange-50 rounded-lg"><Clock size={20} /></div>
           <h3 className="font-bold text-gray-900">Account Activity</h3>
         </div>
         <div className="space-y-4">
           <div>
             <p className="text-xs text-gray-400 mb-1">Last Login</p>
             <p className="font-semibold text-gray-900">Today</p>
           </div>
           <div>
             <p className="text-xs text-gray-400 mb-1">Account Created</p>
             <p className="font-semibold text-gray-900">{userData?.createdAt ? new Date(userData.createdAt).toLocaleDateString() : "January 15, 2024"}</p>
           </div>
           <div>
             <p className="text-xs text-gray-400 mb-1">Role Type</p>
             <p className="font-semibold text-gray-900">{userData?.role || 'Admin'}</p>
           </div>
         </div>
       </div>
    </div>
    
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-8">
      <h3 className="font-bold text-gray-900 mb-6 text-lg">Your Permissions</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
        <div className="flex items-center gap-3 text-gray-700">
          <div className="w-2 h-2 rounded-full bg-[#00BCD4]"></div>
          <span className="font-medium text-sm">Create and manage store users</span>
        </div>
        <div className="flex items-center gap-3 text-gray-700">
          <div className="w-2 h-2 rounded-full bg-[#00BCD4]"></div>
          <span className="font-medium text-sm">Map devices to stores</span>
        </div>
        <div className="flex items-center gap-3 text-gray-700">
          <div className="w-2 h-2 rounded-full bg-[#00BCD4]"></div>
          <span className="font-medium text-sm">Manage content and playlists</span>
        </div>
        <div className="flex items-center gap-3 text-gray-700">
          <div className="w-2 h-2 rounded-full bg-[#00BCD4]"></div>
          <span className="font-medium text-sm">View all store operations</span>
        </div>
      </div>
    </div>
    
    {isChangingPassword && (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-8 animate-in slide-in-from-top-4 duration-300">
        <h3 className="font-bold text-gray-900 mb-6 text-lg">Change Password</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">New Password</label>
            <input 
              type="password" 
              value={passwords.new} 
              onChange={e => setPasswords({...passwords, new: e.target.value})}
              className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" 
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Confirm New Password</label>
            <input 
              type="password" 
              value={passwords.confirm} 
              onChange={e => setPasswords({...passwords, confirm: e.target.value})}
              className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50" 
            />
          </div>
        </div>
        <div className="flex gap-3">
          <button 
            disabled={submitting} 
            onClick={handlePasswordChange}
            className="px-6 py-2.5 bg-[#00BCD4] text-white rounded-lg font-bold hover:bg-[#00ACC1] transition-colors disabled:bg-gray-300"
          >
            {submitting ? "Updating..." : "Update Password"}
          </button>
          <button 
            onClick={() => setIsChangingPassword(false)}
            className="px-6 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-bold hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    )}
    
    <div className="flex gap-4">
      <button className="px-8 py-3 bg-[#FF5722] text-white rounded-xl font-bold hover:bg-[#E64A19] transition-colors shadow-md shadow-[#FF5722]/20">
        Edit Profile
      </button>
      <button 
        onClick={() => setIsChangingPassword(!isChangingPassword)}
        className={`px-6 py-3 border rounded-xl font-bold transition-all ${isChangingPassword ? 'bg-[#0E3B43] text-white border-[#0E3B43]' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
      >
        Change Password
      </button>
    </div>
  </div>
  );
};

// --- Main Layout ---

export default function AccountAdminDashboard() {
  const router = useRouter();
  const [expandedMenu, setExpandedMenu] = useState<string>("stores");
  const [activeView, setActiveView] = useState("dashboard"); // Default
  const [editorTemplateId, setEditorTemplateId] = useState<string | undefined>(undefined);
  const [editorRatio, setEditorRatio] = useState<any>(undefined);

  const handleNavigate = (view: string, extra?: any) => {
    if (extra?.templateId) {
      setEditorTemplateId(extra.templateId);
      if (extra?.ratio) setEditorRatio(extra.ratio);
    } else if (extra?.createNew || view === "templateEditor") {
      setEditorTemplateId(undefined);
      setEditorRatio(undefined);
    }
    setActiveView(view);
  };
  const [editingPlaylist, setEditingPlaylist] = useState<any>(null);
  const [selectedStore, setSelectedStore] = useState<any>(null);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);
  const [loadingSSO, setLoadingSSO] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const id = localStorage.getItem("userId");
    
    if (!token || !id) {
      router.push("/login");
      return;
    }

    const fetchUser = async () => {
      try {
        const res = await fetch(`/api/user?userId=${id}`);
        const data = await res.json();
        if (data.success && data.data && data.data.length > 0) {
          const user = data.data[0];
          if (user.role !== "account_admin") {
            toast.error("Unauthorized access.");
            localStorage.clear();
            router.push("/login");
            return;
          }
          setUserData(user);
        } else {
          localStorage.clear();
          router.push("/login");
        }
      } catch (err) {
        console.error("Failed to fetch profile", err);
        router.push("/login");
      }
    };
    fetchUser();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userId");
    localStorage.removeItem("userRole");
    toast.success("Logged out successfully!");
    router.push("/login");
  };

  const isSubUser = !!userData?.createdBy;
  const permissions = userData?.permissions || [];

  const hasPermission = (permId: string) => {
    if (!isSubUser) return true;
    return permissions.includes(permId);
  };

  const rawSidebarLinks = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, perm: null },
    { 
      id: "video_social_platform", 
      label: "Video & Social Platform", 
      icon: Film,
      perm: null,
      subItems: [
        { id: "ai_video_templates", label: "AI Video Templates", icon: Film },
        { id: "media_library", label: "Media Library", icon: FolderOpen },
        { id: "social_scheduler", label: "Social Media Scheduling", icon: Clock },
        { id: "offers_ads", label: "Offers & Boost Ads", icon: Rocket }
      ]
    },
  
    { 
      id: "campaigns_management", 
      label: "Campaigns & Playlists", 
      icon: MonitorPlay,
      perm: null,
      subItems: [
        { id: "view_all_campaigns", label: "View all campaigns", icon: ListIcon },
        { id: "create_media_playlist", label: "Create media playlist", icon: Plus },
        { id: "timeline_schedules", label: "Timelines / Schedules", icon: Clock },
      ]
    },
    { 
      id: "stores", 
      label: "Store Management", 
      icon: Store,
      perm: "stores",
      subItems: [
        { id: "onboard_store", label: "Onboard new store", icon: Plus },
        { id: "all_stores", label: "View all stores", icon: ListIcon },
        { id: "connect_devices", label: "Connect new devices", icon: Settings2 },
        { id: "all_devices", label: "View all devices", icon: ListIcon }
      ]
    },
    { 
      id: "users", 
      label: "User Management", 
      icon: Users,
      perm: "users",
      subItems: [
        { id: "onboard_user", label: "Onboard Central marketing user", icon: Plus },
        { id: "all_users", label: "View Central marketing user", icon: ListIcon },
        ...(isSubUser ? [] : [{ id: "sub_users", label: "Store Staff", icon: Users }])
      ]
    },
    { id: "barcode_printer", label: "Barcode Printer", icon: QrCode, perm: "barcode_printer" },
    { id: "audit_logs", label: "Audit Logs", icon: ListIcon, perm: "audit_logs" },
    { id: "profile", label: "Profile", icon: User, perm: null },
    { id: "support", label: "Support", icon: HeadphonesIcon, perm: null },
  ];

  const sidebarLinks = rawSidebarLinks.filter(link => {
    if (link.perm && !hasPermission(link.perm)) return false;
    return true;
  });

  const handleMenuClick = async (linkId: string, hasSubItems: boolean) => {
    if (linkId === "video_template") {
      try {
        setLoadingSSO(true);
        const res = await fetch("/api/sso/video-template");
        const data = await res.json();
        if (data.success && data.data?.redirect_url) {
          window.open(data.data.redirect_url, "_blank");
        } else {
          alert("Failed to generate SSO link: " + (data.message || "Unknown error"));
        }
      } catch (err) {
        console.error(err);
        alert("Error generating SSO link");
      } finally {
        setLoadingSSO(false);
      }
      return;
    }
    if (linkId === "support") {
      window.location.href = "mailto:contact@centelonrobotics.tech";
      return;
    }
    if (hasSubItems) {
      const isAlreadyExpanded = expandedMenu === linkId;
      setExpandedMenu(isAlreadyExpanded ? "" : linkId);
      const targetLink = rawSidebarLinks.find(l => l.id === linkId);
      if (targetLink?.subItems && targetLink.subItems.length > 0) {
        const isCurrentSubActive = targetLink.subItems.some(sub => sub.id === activeView);
        if (!isCurrentSubActive) {
          const defaultSub = linkId === "stores" ? "all_stores" : linkId === "users" ? "all_users" : targetLink.subItems[0].id;
          setActiveView(defaultSub);
        }
      }
    } else {
      setActiveView(linkId);
      setExpandedMenu("");
    }
  };

  const renderContent = () => {
    switch (activeView) {
      case "dashboard": return <DashboardView setActiveView={setActiveView} userData={userData} />;
      case "view_all_campaigns": return (
        <ViewAllCampaigns
          onNavigate={(view: any) => {
            if (view === "createMediaPlaylist" || view === "mediaManagement") {
              setEditingPlaylist(null);
              setActiveView("create_media_playlist");
            } else {
              setActiveView(view);
            }
          }}
          onEdit={(p: any) => {
            setEditingPlaylist(p);
            setActiveView("create_media_playlist");
          }}
        />
      );
      case "create_media_playlist": return (
        <CreateMediaPlaylist
          onNavigate={(view: any) => {
            setEditingPlaylist(null);
            if (view === "viewAllCampaigns") {
              setActiveView("view_all_campaigns");
            } else {
              setActiveView(view);
            }
          }}
          editingPlaylist={editingPlaylist}
        />
      );
      case "timeline_schedules": return <TimelineSchedulesView />;
      case "onboard_store": return <OnboardStoreView accountAdminId={userData?._id} customerId={userData?.customerId} onComplete={() => setActiveView("all_stores")} />;
      case "all_stores": return <AllStoresView setActiveView={setActiveView} setSelectedStore={setSelectedStore} accountAdminId={userData?._id} customerId={userData?.customerId} onEdit={(s) => { setSelectedStore(s); setActiveView("edit_store"); }} />;
      case "edit_store": return <EditStoreView store={selectedStore} accountAdminId={userData?._id} customerId={userData?.customerId} onComplete={() => setActiveView("all_stores")} />;
      case "store_detail": return <StoreDetailView store={selectedStore} setActiveView={setActiveView} onEdit={(s) => { setSelectedStore(s); setActiveView("edit_store"); }} />;
      case "connect_devices": return <AssignDeviceView customerId={userData?.customerId} accountAdminId={userData?._id} />;
      case "all_devices": return <AllDevicesView customerId={userData?.customerId} setActiveView={setActiveView} />;
      case "onboard_user": return <OnboardUserView accountAdminId={userData?._id} customerId={userData?.customerId} onComplete={() => setActiveView("all_users")} />;
      case "all_users": return <ViewUsersView accountAdminId={userData?._id} onEdit={(u) => { setSelectedUser(u); setActiveView("edit_user"); }} />;
      case "edit_user": return <EditUserView user={selectedUser} accountAdminId={userData?._id} customerId={userData?.customerId} onComplete={() => setActiveView("all_users")} />;
      case "create_announcement": return (
        <div className="pb-12">
          <h1 className="text-3xl font-bold text-[#10353C] mb-1">Create announcement</h1>
          <p className="text-sm text-[#64748B] mb-8">Deploy audio announcements across your customer's stores.</p>
          <CreateAnnouncementWizard 
            userId={userData?._id} 
            customerId={userData?.customerId} 
            userRole="account_admin" 
            onNavigate={(view) => setActiveView(view === "dashboard" ? "dashboard" : view)} 
          />
        </div>
      );
      case "sub_users": return <SubUsersView creatorId={userData?._id} role={userData?.role || 'account_admin'} isAccountAdminCreatingStoreStaff={true} />;
      case "ai_video_templates": return <AIVideoTemplatesView onNavigate={handleNavigate} storeUserId={userData?._id} />;
      case "media_library": return <MediaLibraryView storeUserId={userData?._id} />;
      case "social_scheduler": return <SocialSchedulerView onNavigate={handleNavigate} storeUserId={userData?._id} />;
      case "offers_ads": return <OffersAdsPanel mode="admin" userId={userData?._id} userRole={userData?.role || "account_admin"} />;
      case "barcode_printer": return <BarcodePrinterModule mode="central" userData={userData} />;
      case "templateEditor": return <TemplateEditorView onNavigate={handleNavigate} initialTemplateId={editorTemplateId} initialRatio={editorRatio} key={editorTemplateId || "account_admin_editor"} />;
      case "audit_logs": return <AuditLogsView userId={userData?._id} />;
      case "profile": return <ProfileView userData={userData} />;
      default: return <div className="text-gray-500 font-medium">This module is under development.</div>;
    }
  };

  return (
    <div className="flex h-screen bg-[#EBF5F6] font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className={`bg-[#122A30] flex flex-col h-full text-white/80 shrink-0 shadow-xl z-20 transition-all duration-300 ${activeView === "templateEditor" ? "w-0 opacity-0 overflow-hidden pointer-events-none p-0" : "w-[260px]"}`}>
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00BCD4] flex items-center justify-center shrink-0 text-white shadow-md">
            <MonitorSmartphone size={24} />
          </div>
          <div>
            <h1 className="text-white font-bold text-lg leading-tight">DeviceHub</h1>
            <p className="text-[#00BCD4] text-[10px]">Account Admin Portal</p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto custom-scrollbar">
          {sidebarLinks.map((link) => {
             const isParentOfActive = !!link.subItems?.some(sub => sub.id === activeView);
             const isExpanded = expandedMenu === link.id || isParentOfActive;
             const isDirectlyActive = activeView === link.id;
             
             return (
               <div key={link.id} className="mb-1">
                 <button
                   type="button"
                   onClick={() => handleMenuClick(link.id, !!link.subItems)}
                   className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl transition-all duration-300 cursor-pointer select-none ${
                     isDirectlyActive
                       ? "bg-[#FF5722] text-white shadow-lg shadow-[#FF5722]/20 font-semibold"
                       : isParentOfActive
                       ? "bg-white/10 text-white font-semibold"
                       : "hover:bg-white/5 text-white/70 hover:text-white"
                   }`}
                 >
                   <div className="flex items-center gap-3">
                     <link.icon
                       size={20}
                       className={
                         isDirectlyActive
                           ? "text-white"
                           : isParentOfActive
                           ? "text-[#00BCD4]"
                           : "text-[#00BCD4]"
                       }
                     />
                     <span className="text-sm font-medium pr-2">{link.label}</span>
                   </div>
                   {link.subItems && (
                     <div
                       role="button"
                       tabIndex={0}
                       onClick={(e) => {
                         e.stopPropagation();
                         setExpandedMenu(isExpanded ? "" : link.id);
                       }}
                       className="p-1 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                       title={isExpanded ? "Collapse" : "Expand"}
                     >
                       <ChevronDown
                         size={16}
                         className={`opacity-60 transition-transform duration-200 ${
                           isExpanded ? "rotate-180" : ""
                         } ${isDirectlyActive || isParentOfActive ? "text-white" : ""}`}
                       />
                     </div>
                   )}
                 </button>

                 {/* Expanded Sub-items */}
                 {link.subItems && isExpanded && (
                   <div className="mt-1 space-y-1 ml-4 pl-4 border-l border-white/10">
                     {link.subItems.map(subItem => {
                       const isSubActive = activeView === subItem.id;
                       return (
                         <button
                           type="button"
                           key={subItem.id}
                           onClick={(e) => {
                             e.preventDefault();
                             e.stopPropagation();
                             setActiveView(subItem.id);
                             setExpandedMenu(link.id);
                           }}
                           className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm font-medium cursor-pointer select-none ${
                             isSubActive
                               ? "bg-[#FF5722] text-white shadow-md shadow-[#FF5722]/30 font-bold"
                               : "text-white/70 hover:text-white hover:bg-white/10"
                           }`}
                         >
                           {isSubActive ? (
                             <subItem.icon size={16} className="text-white opacity-100 shrink-0" />
                           ) : (
                             <ListIcon size={16} className="text-[#00BCD4] opacity-75 shrink-0" />
                           )}
                           <span className="text-left whitespace-normal leading-tight">{subItem.label}</span>
                         </button>
                       );
                     })}
                   </div>
                 )}
               </div>
             );
          })}

          <div className="mt-4 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-300 hover:bg-white/5 text-white/70 hover:text-white cursor-pointer select-none"
            >
              <LogOut size={20} className="text-[#00BCD4]" />
              <span className="text-sm font-medium">Logout</span>
            </button>
          </div>
        </nav>

        <div className="p-6 mt-auto border-t border-white/5">
          <div className="bg-[#18363D] rounded-xl p-4">
            <p className="text-white/40 text-[10px] mb-1">Platform Version</p>
            <p className="text-white font-bold text-sm">v2.4.1</p>
            <div className="h-px bg-white/10 my-3 w-full"></div>
            <p className="text-white/40 text-[10px]">Last updated: Mar 23, 2026</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="h-[72px] bg-white border-b border-gray-100 flex items-center justify-between px-8 shrink-0 z-10 shadow-sm relative z-30">
          <div className="w-[500px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="Search devices, stores, media..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/50 transition-all font-medium"
            />
          </div>
          
          <div className="flex items-center gap-6">
            <button className="relative p-2 text-gray-500 hover:text-gray-900 transition-colors">
              <Bell size={20} />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
            </button>
            
            <div className="flex items-center gap-3 border-l border-gray-100 pl-6 cursor-pointer">
              <div className="w-10 h-10 rounded-full bg-[#00BCD4] text-white flex items-center justify-center font-bold shadow-md shadow-[#00BCD4]/20 uppercase">
                {userData?.operatorName ? userData.operatorName.charAt(0) : (userData?.username ? userData.username.charAt(0) : "A")}
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900">{userData?.operatorName || userData?.username || "Account Admin"}</h3>
                <p className="text-[10px] font-bold text-gray-500 tracking-wider">Account Admin</p>
              </div>
              <ChevronDown size={14} className="text-gray-400 ml-2" />
            </div>
          </div>
        </header>

        <div className={`flex-1 overflow-y-auto ${activeView === "templateEditor" ? "p-0 overflow-hidden bg-white" : "p-8 content-scrollbar bg-[#EBF5F6]"}`}>
          <div className={activeView === "templateEditor" ? "w-full h-full" : "max-w-[1200px] mx-auto"}>
             {renderContent()}
          </div>
        </div>
      </div>
      
      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .content-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .content-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .content-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(0, 0, 0, 0.1);
          border-radius: 10px;
        }
      `}</style>
    </div>
  );
}
