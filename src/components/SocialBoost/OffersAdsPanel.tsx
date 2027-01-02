"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  FaRocket,
  FaFacebook,
  FaInstagram,
  FaCopy,
  FaSearch,
  FaSyncAlt,
  FaExclamationTriangle,
  FaCheckCircle,
  FaPause,
  FaPlay,
  FaTrash,
  FaTimes,
  FaStore,
  FaCode,
  FaTag,
  FaSpinner,
  FaEye,
  FaPaperPlane,
  FaChevronDown,
  FaChevronUp,
  FaThLarge,
  FaList,
  FaSlidersH,
  FaGlobe,
  FaBullseye,
  FaShoppingBag,
  FaUserPlus,
  FaHeart,
  FaMobileAlt,
  FaExternalLinkAlt,
  FaShieldAlt,
  FaCheck,
  FaVideo,
} from "react-icons/fa";

export interface StoreSummary {
  _id: string;
  storeName: string;
  username: string;
  email: string;
  storeLocation?: string;
  role?: string;
  hasFacebook: boolean;
  facebookPageName?: string;
  facebookPageId?: string;
  hasInstagram: boolean;
  instagramUsername?: string;
  instagramBusinessId?: string;
  hasAdAccount: boolean;
  adAccountId?: string;
  hasAdsToken: boolean;
  metaCurrency?: string;
}

export interface ChannelPostInfo {
  socialPostId: string | null;
  metaPostId: string | null;
  externalPostId?: string | null;
  isPlaceholderId?: boolean;
  status: string;
  mediaUrl?: string;
  mediaType?: string;
  message?: string;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  errorMessage?: string | null;
  metaError?: any;
}

export interface BoostRecord {
  _id: string;
  boostId: string;
  storeUserId: string | { _id: string; storeName?: string; username?: string };
  store?: StoreSummary | null;
  offerId: string;
  offerName?: string;
  channel: "facebook" | "instagram";
  metaPostId?: string | null;
  adAccountId?: string;
  campaignName: string;
  objective: string;
  optimizationGoal?: string;
  billingEvent?: string;
  budgetType: "daily" | "lifetime";
  dailyBudget?: number | null;
  lifetimeBudget?: number | null;
  currency: string;
  status: string;
  metaStatus: string;
  startTime?: string | null;
  endTime?: string | null;
  durationDays?: number | null;
  dryRun?: boolean;
  metaCampaignId?: string | null;
  metaAdSetId?: string | null;
  metaCreativeId?: string | null;
  metaAdId?: string | null;
  metaError?: any;
  failedStep?: string | null;
  errorMessage?: string | null;
  metaRawResponse?: any;
  targeting?: any;
  callToAction?: any;
  externalSource?: string | null;
  externalReferenceId?: string | null;
  createdAt: string;
}

export interface OfferAdItem {
  _id: string;
  offerId: string;
  offerName: string;
  offerDescription: string;
  tagline?: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt: string;
  storeUserId: string;
  store: StoreSummary | null;
  facebookPost: ChannelPostInfo | null;
  instagramPost: ChannelPostInfo | null;
  hasMetaPostId: boolean;
  hasFailedPost: boolean;
  postsCount: number;
  boosts: BoostRecord[];
  boostsCount: number;
  activeBoostsCount: number;
  failedBoostsCount: number;
}

interface OffersAdsPanelProps {
  mode: "admin" | "store";
  userId?: string;
  userRole?: string;
  storeName?: string;
  defaultStoreId?: string;
  compact?: boolean;
}

const GOAL_CARDS = [
  {
    id: "OUTCOME_ENGAGEMENT",
    label: "Engagement",
    desc: "Likes, comments & shares",
    defaultOpt: "POST_ENGAGEMENT",
    icon: FaHeart,
    color: "text-rose-600 bg-rose-50 border-rose-200",
  },
  {
    id: "OUTCOME_TRAFFIC",
    label: "Traffic",
    desc: "Clicks to your website",
    defaultOpt: "LINK_CLICKS",
    icon: FaExternalLinkAlt,
    color: "text-blue-600 bg-blue-50 border-blue-200",
  },
  {
    id: "OUTCOME_AWARENESS",
    label: "Awareness",
    desc: "Maximum local reach",
    defaultOpt: "REACH",
    icon: FaGlobe,
    color: "text-teal-600 bg-teal-50 border-teal-200",
  },
  {
    id: "OUTCOME_LEADS",
    label: "Leads",
    desc: "Collect customer enquiries",
    defaultOpt: "LEAD_GENERATION",
    icon: FaUserPlus,
    color: "text-indigo-600 bg-indigo-50 border-indigo-200",
  },
  {
    id: "OUTCOME_SALES",
    label: "Sales",
    desc: "Drive store conversions",
    defaultOpt: "OFFSITE_CONVERSIONS",
    icon: FaShoppingBag,
    color: "text-emerald-600 bg-emerald-50 border-emerald-200",
  },
  {
    id: "OUTCOME_APP_PROMOTION",
    label: "App Promo",
    desc: "Promote mobile installs",
    defaultOpt: "LINK_CLICKS",
    icon: FaMobileAlt,
    color: "text-amber-600 bg-amber-50 border-amber-200",
  },
];

const OPTIMIZATION_GOALS = [
  "POST_ENGAGEMENT",
  "LINK_CLICKS",
  "REACH",
  "IMPRESSIONS",
  "LANDING_PAGE_VIEWS",
  "THRUPLAY",
  "PAGE_LIKES",
  "LEAD_GENERATION",
  "OFFSITE_CONVERSIONS",
  "CONVERSATIONS",
];

const BILLING_EVENTS = ["IMPRESSIONS", "LINK_CLICKS", "THRUPLAY", "POST_ENGAGEMENT"];
const BID_STRATEGIES = ["LOWEST_COST_WITHOUT_CAP", "LOWEST_COST_WITH_BID_CAP", "COST_CAP"];
const CTA_TYPES = [
  "NO_BUTTON",
  "LEARN_MORE",
  "SHOP_NOW",
  "SIGN_UP",
  "ORDER_NOW",
  "BOOK_TRAVEL",
  "CALL_NOW",
  "MESSAGE_PAGE",
  "WHATSAPP_MESSAGE",
  "GET_OFFER",
  "CONTACT_US",
  "DOWNLOAD",
];
const CURRENCIES = ["AUD", "USD", "INR", "GBP", "EUR", "AED", "SGD", "CAD"];
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  AUD: "A$",
  INR: "₹",
  GBP: "£",
  EUR: "€",
  AED: "AED ",
  SGD: "S$",
  CAD: "C$",
};
const BUDGET_PRESETS = [5, 10, 25, 50, 100];
const DURATION_PRESETS = [3, 5, 7, 14, 30];
const SPECIAL_AD_CATS = ["EMPLOYMENT", "HOUSING", "CREDIT", "ISSUES_ELECTIONS_POLITICS"];
const PUBLISHER_PLATFORMS = ["facebook", "instagram", "audience_network", "messenger"];
const DEVICE_PLATFORMS = ["mobile", "desktop"];

function currencySymbol(code?: string) {
  return CURRENCY_SYMBOLS[(code || "USD").toUpperCase()] || `${code || "USD"} `;
}

function statusPillClass(status?: string): string {
  switch ((status || "").toLowerCase()) {
    case "published":
    case "active":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "scheduled":
    case "paused":
    case "pending_review":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "failed":
      return "bg-red-50 text-red-700 border-red-200";
    case "dry_run":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

function safeJsonParse(str: string): { ok: boolean; value?: any; error?: string } {
  const trimmed = str.trim();
  if (!trimmed) return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch (e: any) {
    return { ok: false, error: e?.message || "Invalid JSON" };
  }
}

function getPreviewMedia(item: OfferAdItem): { url: string; type: string } | null {
  const fb = item.facebookPost;
  const ig = item.instagramPost;
  if (fb?.mediaUrl) return { url: fb.mediaUrl, type: fb.mediaType || "video" };
  if (ig?.mediaUrl) return { url: ig.mediaUrl, type: ig.mediaType || "video" };
  return null;
}

export default function OffersAdsPanel({
  mode,
  userId,
  userRole,
  storeName,
  defaultStoreId,
  compact = false,
}: OffersAdsPanelProps) {
  const [activeTab, setActiveTab] = useState<"offers" | "ads" | "api">("offers");
  const [viewLayout, setViewLayout] = useState<"cards" | "table">("cards");
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [items, setItems] = useState<OfferAdItem[]>([]);
  const [orphanPosts, setOrphanPosts] = useState<any[]>([]);
  const [boosts, setBoosts] = useState<BoostRecord[]>([]);
  const [summary, setSummary] = useState({
    totalStores: 0,
    totalOffers: 0,
    withMetaPostIdCount: 0,
    failedPostsCount: 0,
    totalBoosts: 0,
    activeBoosts: 0,
    pausedBoosts: 0,
    failedBoosts: 0,
  });

  // Filters
  const [selectedStoreId, setSelectedStoreId] = useState<string>(defaultStoreId || "");
  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState<"all" | "running" | "ready" | "paused" | "missing" | "failed">("all");
  const [boostStatusFilter, setBoostStatusFilter] = useState<string>("all");

  // API docs state
  const [apiEndpointKey, setApiEndpointKey] = useState<"ext_boost" | "int_boost" | "list_boosts" | "update_boost" | "offers_ads">("ext_boost");
  const [apiSnippetLang, setApiSnippetLang] = useState<"curl" | "js" | "json">("curl");
  const [apiPayloadMode, setApiPayloadMode] = useState<"minimal" | "full">("minimal");

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = (msg: string, type: "success" | "error" | "info" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Action states
  const [retryingPostId, setRetryingPostId] = useState<string | null>(null);
  const [updatingBoostId, setUpdatingBoostId] = useState<string | null>(null);
  const [inspectData, setInspectData] = useState<{ title: string; subtitle?: string; payload: any; isError?: boolean } | null>(null);

  // Boost Modal State
  const [boostModalOpen, setBoostModalOpen] = useState(false);
  const [boostTargetOffer, setBoostTargetOffer] = useState<OfferAdItem | null>(null);
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    targeting: false,
    placements: false,
    cta: false,
    delivery: false,
    overrides: false,
  });
  const [boostForm, setBoostForm] = useState({
    offerId: "",
    storeUserId: "",
    channels: ["facebook"] as ("facebook" | "instagram")[],
    metaPostIdOverride: "",
    campaignName: "",
    objective: "OUTCOME_ENGAGEMENT",
    buyingType: "AUCTION",
    optimizationGoal: "POST_ENGAGEMENT",
    billingEvent: "IMPRESSIONS",
    destinationType: "",
    metaStatus: "PAUSED" as "PAUSED" | "ACTIVE",
    budgetType: "daily" as "daily" | "lifetime",
    budgetAmount: "10",
    budgetUnit: "major" as "major" | "minor",
    currency: "AUD",
    useCampaignBudget: false,
    bidStrategy: "LOWEST_COST_WITHOUT_CAP",
    bidAmount: "",
    startTime: "",
    endTime: "",
    durationDays: "7",
    showCustomDates: false,
    // Quick audience
    countries: "AU",
    ageMin: "18",
    ageMax: "65",
    genders: "all",
    advantageAudience: true,
    // Optional Detailed targeting
    regions: "",
    cities: "",
    zips: "",
    latitude: "",
    longitude: "",
    radius: "10",
    distanceUnit: "kilometer" as "kilometer" | "mile",
    interests: "",
    behaviors: "",
    locales: "",
    customAudiences: "",
    excludedCustomAudiences: "",
    rawTargetingJson: "",
    // Optional Placements
    publisherPlatforms: [] as string[],
    facebookPositions: "",
    instagramPositions: "",
    devicePlatforms: [] as string[],
    // Optional CTA
    ctaType: "NO_BUTTON",
    ctaLink: "",
    // Optional Delivery
    specialAdCategories: [] as string[],
    pacingType: "",
    promotedObjectJson: "",
    attributionSpecJson: "",
    trackingSpecsJson: "",
    // Optional Overrides & Third-Party
    adAccountIdOverride: "",
    accessTokenOverride: "",
    facebookPageIdOverride: "",
    instagramBusinessIdOverride: "",
    rawCreativeJson: "",
    externalSource: "",
    externalReferenceId: "",
    dryRun: false,
  });
  const [boostSubmitting, setBoostSubmitting] = useState(false);
  const [boostResponse, setBoostResponse] = useState<any | null>(null);

  const effectiveUserId = useMemo(() => {
    if (userId) return userId;
    if (typeof window !== "undefined") return localStorage.getItem("userId") || "";
    return "";
  }, [userId]);

  const effectiveRole = useMemo(() => {
    if (userRole) return userRole;
    return mode === "admin" ? "admin" : "store";
  }, [userRole, mode]);

  useEffect(() => {
    if (defaultStoreId) setSelectedStoreId(defaultStoreId);
  }, [defaultStoreId]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (effectiveUserId) params.set("userId", effectiveUserId);
      if (effectiveRole) params.set("role", effectiveRole);
      if (selectedStoreId) params.set("filterStoreId", selectedStoreId);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/social/offers-ads?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setStores(data.stores || []);
        setItems(data.items || []);
        setOrphanPosts(data.orphanPosts || []);
        setBoosts(data.boosts || []);
        if (data.summary) setSummary(data.summary);
      } else {
        showToast(data.message || "Failed to load offers & ads", "error");
      }
    } catch {
      showToast("Network error loading offers & ads", "error");
    } finally {
      setLoading(false);
    }
  }, [effectiveUserId, effectiveRole, selectedStoreId, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const copyText = (val: string, label = "value") => {
    navigator.clipboard.writeText(val);
    showToast(`Copied ${label}!`, "info");
  };

  const toggleAccordion = (key: string) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openBoostModal = (offer?: OfferAdItem, preferredChannel?: "facebook" | "instagram") => {
    setBoostResponse(null);
    if (offer) {
      setBoostTargetOffer(offer);
      const defaultChannels: ("facebook" | "instagram")[] = preferredChannel
        ? [preferredChannel]
        : [
            ...(offer.facebookPost?.metaPostId ? (["facebook"] as const) : []),
            ...(offer.instagramPost?.metaPostId ? (["instagram"] as const) : []),
          ];
      setBoostForm((prev) => ({
        ...prev,
        offerId: offer.offerId,
        storeUserId: offer.storeUserId,
        channels: defaultChannels.length > 0 ? defaultChannels : ["facebook"],
        metaPostIdOverride: "",
        campaignName: `${offer.offerName} - Boost`,
        currency: offer.store?.metaCurrency || prev.currency || "AUD",
        adAccountIdOverride: "",
        accessTokenOverride: "",
      }));
    } else {
      setBoostTargetOffer(null);
      setBoostForm((prev) => ({
        ...prev,
        offerId: "",
        storeUserId: selectedStoreId || effectiveUserId || "",
        channels: ["facebook"],
        metaPostIdOverride: "",
        campaignName: "",
        adAccountIdOverride: "",
        accessTokenOverride: "",
      }));
    }
    setBoostModalOpen(true);
  };

  const toggleBoostChannel = (ch: "facebook" | "instagram") => {
    setBoostForm((prev) => {
      const exists = prev.channels.includes(ch);
      if (exists && prev.channels.length === 1) return prev;
      return {
        ...prev,
        channels: exists ? prev.channels.filter((c) => c !== ch) : [...prev.channels, ch],
      };
    });
  };

  const toggleListValue = (field: "specialAdCategories" | "publisherPlatforms" | "devicePlatforms", val: string) => {
    setBoostForm((prev) => {
      const arr = prev[field];
      return {
        ...prev,
        [field]: arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val],
      };
    });
  };

  const estimatedTotal = useMemo(() => {
    const amt = Number(boostForm.budgetAmount || 0);
    const days = Number(boostForm.durationDays || 1);
    if (isNaN(amt) || amt <= 0) return 0;
    const channelCount = Math.max(1, boostForm.channels.length);
    if (boostForm.budgetType === "lifetime") return amt * channelCount;
    return amt * Math.max(1, isNaN(days) ? 1 : days) * channelCount;
  }, [boostForm.budgetAmount, boostForm.durationDays, boostForm.budgetType, boostForm.channels.length]);

  const buildBoostPayload = (): { ok: boolean; payload?: Record<string, any>; error?: string } => {
    const rawTargetingParsed = safeJsonParse(boostForm.rawTargetingJson);
    if (!rawTargetingParsed.ok) return { ok: false, error: `Raw Targeting JSON error: ${rawTargetingParsed.error}` };
    const promotedParsed = safeJsonParse(boostForm.promotedObjectJson);
    if (!promotedParsed.ok) return { ok: false, error: `Promoted Object JSON error: ${promotedParsed.error}` };
    const attrParsed = safeJsonParse(boostForm.attributionSpecJson);
    if (!attrParsed.ok) return { ok: false, error: `Attribution Spec JSON error: ${attrParsed.error}` };
    const trackParsed = safeJsonParse(boostForm.trackingSpecsJson);
    if (!trackParsed.ok) return { ok: false, error: `Tracking Specs JSON error: ${trackParsed.error}` };
    const creativeParsed = safeJsonParse(boostForm.rawCreativeJson);
    if (!creativeParsed.ok) return { ok: false, error: `Raw Creative JSON error: ${creativeParsed.error}` };

    const targeting: Record<string, any> = rawTargetingParsed.value
      ? rawTargetingParsed.value
      : {
          ...(boostForm.countries.trim()
            ? { countries: boostForm.countries.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean) }
            : {}),
          ageMin: Number(boostForm.ageMin || 18),
          ageMax: Number(boostForm.ageMax || 65),
          ...(boostForm.genders !== "all" ? { genders: boostForm.genders } : {}),
          ...(boostForm.regions.trim()
            ? { regions: boostForm.regions.split(",").map((s) => ({ key: s.trim() })).filter((x) => x.key) }
            : {}),
          ...(boostForm.cities.trim()
            ? { cities: boostForm.cities.split(",").map((s) => ({ key: s.trim() })).filter((x) => x.key) }
            : {}),
          ...(boostForm.zips.trim()
            ? { zips: boostForm.zips.split(",").map((s) => ({ key: s.trim() })).filter((x) => x.key) }
            : {}),
          ...(boostForm.latitude.trim() && boostForm.longitude.trim()
            ? {
                latitude: Number(boostForm.latitude),
                longitude: Number(boostForm.longitude),
                radius: Number(boostForm.radius || 10),
                distanceUnit: boostForm.distanceUnit,
              }
            : {}),
          ...(boostForm.interests.trim()
            ? { interests: boostForm.interests.split(",").map((s) => s.trim()).filter(Boolean) }
            : {}),
          ...(boostForm.behaviors.trim()
            ? { behaviors: boostForm.behaviors.split(",").map((s) => s.trim()).filter(Boolean) }
            : {}),
          ...(boostForm.locales.trim()
            ? { locales: boostForm.locales.split(",").map((s) => Number(s.trim())).filter((n) => !isNaN(n)) }
            : {}),
          ...(boostForm.publisherPlatforms.length > 0 ? { publisherPlatforms: boostForm.publisherPlatforms } : {}),
          ...(boostForm.facebookPositions.trim()
            ? { facebookPositions: boostForm.facebookPositions.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) }
            : {}),
          ...(boostForm.instagramPositions.trim()
            ? { instagramPositions: boostForm.instagramPositions.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) }
            : {}),
          ...(boostForm.devicePlatforms.length > 0 ? { devicePlatforms: boostForm.devicePlatforms } : {}),
          ...(boostForm.customAudiences.trim()
            ? { customAudiences: boostForm.customAudiences.split(",").map((s) => s.trim()).filter(Boolean) }
            : {}),
          ...(boostForm.excludedCustomAudiences.trim()
            ? { excludedCustomAudiences: boostForm.excludedCustomAudiences.split(",").map((s) => s.trim()).filter(Boolean) }
            : {}),
          advantageAudience: boostForm.advantageAudience,
        };

    const payload: Record<string, any> = {
      ...(boostForm.offerId.trim() ? { offerId: boostForm.offerId.trim() } : {}),
      ...(boostForm.storeUserId ? { storeUserId: boostForm.storeUserId } : {}),
      channels: boostForm.channels,
      ...(boostForm.campaignName.trim() ? { campaignName: boostForm.campaignName.trim() } : {}),
      objective: boostForm.objective,
      buyingType: boostForm.buyingType,
      optimizationGoal: boostForm.optimizationGoal,
      billingEvent: boostForm.billingEvent,
      ...(boostForm.destinationType.trim() ? { destinationType: boostForm.destinationType.trim() } : {}),
      metaStatus: boostForm.metaStatus,
      budgetType: boostForm.budgetType,
      ...(boostForm.budgetType === "daily"
        ? { dailyBudget: Number(boostForm.budgetAmount) }
        : { lifetimeBudget: Number(boostForm.budgetAmount) }),
      budgetUnit: boostForm.budgetUnit,
      currency: boostForm.currency,
      useCampaignBudget: boostForm.useCampaignBudget,
      bidStrategy: boostForm.bidStrategy,
      ...(boostForm.bidAmount.trim() ? { bidAmount: Number(boostForm.bidAmount) } : {}),
      ...(boostForm.startTime ? { startTime: new Date(boostForm.startTime).toISOString() } : {}),
      ...(boostForm.endTime ? { endTime: new Date(boostForm.endTime).toISOString() } : {}),
      ...(boostForm.durationDays && !boostForm.endTime ? { durationDays: Number(boostForm.durationDays) } : {}),
      ...(boostForm.specialAdCategories.length > 0 ? { specialAdCategories: boostForm.specialAdCategories } : {}),
      ...(boostForm.pacingType.trim()
        ? { pacingType: boostForm.pacingType.split(",").map((s) => s.trim()).filter(Boolean) }
        : {}),
      targeting,
      ...(boostForm.ctaType && boostForm.ctaType !== "NO_BUTTON"
        ? {
            callToAction: {
              type: boostForm.ctaType,
              ...(boostForm.ctaLink.trim() ? { link: boostForm.ctaLink.trim() } : {}),
            },
          }
        : {}),
      ...(promotedParsed.value ? { promotedObject: promotedParsed.value } : {}),
      ...(attrParsed.value ? { attributionSpec: attrParsed.value } : {}),
      ...(trackParsed.value ? { trackingSpecs: trackParsed.value } : {}),
      ...(creativeParsed.value ? { rawCreative: creativeParsed.value } : {}),
      ...(boostForm.metaPostIdOverride.trim() ? { metaPostId: boostForm.metaPostIdOverride.trim() } : {}),
      ...(boostForm.adAccountIdOverride.trim() ? { adAccountId: boostForm.adAccountIdOverride.trim() } : {}),
      ...(boostForm.accessTokenOverride.trim() ? { accessToken: boostForm.accessTokenOverride.trim() } : {}),
      ...(boostForm.facebookPageIdOverride.trim() ? { facebookPageId: boostForm.facebookPageIdOverride.trim() } : {}),
      ...(boostForm.instagramBusinessIdOverride.trim() ? { instagramBusinessId: boostForm.instagramBusinessIdOverride.trim() } : {}),
      ...(boostForm.externalSource.trim() ? { externalSource: boostForm.externalSource.trim() } : {}),
      ...(boostForm.externalReferenceId.trim() ? { externalReferenceId: boostForm.externalReferenceId.trim() } : {}),
      dryRun: boostForm.dryRun,
    };

    return { ok: true, payload };
  };

  const handleSubmitBoost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boostForm.offerId.trim() && !boostForm.metaPostIdOverride.trim()) {
      showToast("Please enter an Offer ID (or a direct Meta Post ID)", "error");
      return;
    }
    if (!boostForm.dryRun && (!boostForm.budgetAmount || Number(boostForm.budgetAmount) <= 0)) {
      showToast("Please enter a positive budget amount", "error");
      return;
    }
    const built = buildBoostPayload();
    if (!built.ok) {
      showToast(built.error || "Invalid JSON in optional settings", "error");
      return;
    }

    setBoostSubmitting(true);
    setBoostResponse(null);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const res = await fetch("/api/social/boost", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(built.payload),
      });
      const data = await res.json();
      setBoostResponse({ httpStatus: res.status, ...data });

      if (data.success) {
        showToast(
          boostForm.dryRun
            ? "Dry run passed! Payload preview ready."
            : boostForm.metaStatus === "ACTIVE"
            ? "Ad published and LIVE on Meta!"
            : "Ad created & saved as Paused on Meta!",
          "success"
        );
        fetchData();
      } else {
        showToast(data.error || data.message || "Meta rejected the ad — check details", "error");
        fetchData();
      }
    } catch (err: any) {
      setBoostResponse({ success: false, error: err?.message || "Network error" });
      showToast("Network error publishing ad", "error");
    } finally {
      setBoostSubmitting(false);
    }
  };

  const handleRetryPublish = async (socialPostId: string, channel: string) => {
    setRetryingPostId(socialPostId);
    try {
      const res = await fetch(`/api/social/posts/${socialPostId}/publish`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        showToast(`Published to ${channel}! Meta ID: ${data.metaPostId}`, "success");
      } else {
        showToast(data.message || `Failed to publish to ${channel}`, "error");
        setInspectData({
          title: `Meta Publish Error (${channel.toUpperCase()})`,
          subtitle: `Offer ID: ${data.offerId || "—"}`,
          payload: data,
          isError: true,
        });
      }
      fetchData();
    } catch {
      showToast("Network error publishing to Meta", "error");
    } finally {
      setRetryingPostId(null);
    }
  };

  const handleToggleBoostStatus = async (boost: BoostRecord) => {
    const nextMetaStatus = boost.status === "active" ? "PAUSED" : "ACTIVE";
    setUpdatingBoostId(boost._id);
    try {
      const res = await fetch(`/api/social/boost/${boost.boostId || boost._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metaStatus: nextMetaStatus }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Ad ${boost.boostId} is now ${nextMetaStatus}`, "success");
      } else {
        showToast(data.message || "Failed to update ad status", "error");
        setInspectData({ title: `Meta Update Error (${boost.boostId})`, payload: data, isError: true });
      }
      fetchData();
    } catch {
      showToast("Network error updating ad status", "error");
    } finally {
      setUpdatingBoostId(null);
    }
  };

  const handleDeleteBoost = async (boost: BoostRecord) => {
    if (!confirm(`Delete ad record ${boost.boostId}?`)) return;
    setUpdatingBoostId(boost._id);
    try {
      const res = await fetch(`/api/social/boost/${boost.boostId || boost._id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        showToast(`Ad ${boost.boostId} deleted`, "success");
        fetchData();
      } else {
        showToast(data.message || "Failed to delete ad", "error");
      }
    } catch {
      showToast("Network error deleting ad", "error");
    } finally {
      setUpdatingBoostId(null);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (quickFilter === "running") return item.activeBoostsCount > 0;
      if (quickFilter === "ready") return item.hasMetaPostId && item.activeBoostsCount === 0;
      if (quickFilter === "paused") return item.boosts.some((b) => b.status === "paused");
      if (quickFilter === "missing") return !item.hasMetaPostId;
      if (quickFilter === "failed") return item.hasFailedPost || item.failedBoostsCount > 0;
      return true;
    });
  }, [items, quickFilter]);

  const filteredBoosts = useMemo(() => {
    return boosts.filter((b) => {
      if (boostStatusFilter !== "all" && b.status !== boostStatusFilter) return false;
      if (search.trim()) {
        const s = search.trim().toLowerCase();
        return (
          b.boostId?.toLowerCase().includes(s) ||
          b.offerId?.toLowerCase().includes(s) ||
          b.campaignName?.toLowerCase().includes(s) ||
          (b.metaPostId || "").toLowerCase().includes(s) ||
          (b.offerName || "").toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [boosts, boostStatusFilter, search]);

  const runningOffersCount = useMemo(() => items.filter((i) => i.activeBoostsCount > 0).length, [items]);
  const readyOffersCount = useMemo(() => items.filter((i) => i.hasMetaPostId && i.activeBoostsCount === 0).length, [items]);

  // API Integration snippets for this platform + third-party apps
  const apiOrigin = typeof window !== "undefined" ? window.location.origin : "https://iot-test.metizstoresparc.com";
  const sampleOfferId = items[0]?.offerId || "482910";
  const apiPayloadObj = useMemo(() => {
    if (apiPayloadMode === "minimal") {
      return {
        offerId: sampleOfferId,
        dailyBudget: 15,
        durationDays: 7,
      };
    }
    return {
      offerId: sampleOfferId,
      channels: ["facebook", "instagram"],
      campaignName: "Weekend Flash Sale Boost",
      objective: "OUTCOME_ENGAGEMENT",
      optimizationGoal: "POST_ENGAGEMENT",
      billingEvent: "IMPRESSIONS",
      budgetType: "daily",
      dailyBudget: 25,
      currency: "AUD",
      durationDays: 7,
      metaStatus: "PAUSED",
      bidStrategy: "LOWEST_COST_WITHOUT_CAP",
      specialAdCategories: [],
      targeting: {
        countries: ["AU"],
        ageMin: 18,
        ageMax: 55,
        genders: [1, 2],
        interests: ["Shopping", "Retail"],
        publisherPlatforms: ["facebook", "instagram"],
        devicePlatforms: ["mobile", "desktop"],
        advantageAudience: true,
      },
      callToAction: {
        type: "LEARN_MORE",
        link: "https://yourstore.example.com/offer",
      },
      externalSource: "my_partner_app",
      externalReferenceId: "EXT-ORDER-9001",
      dryRun: true,
    };
  }, [apiPayloadMode, sampleOfferId]);

  const activeEndpointMeta = useMemo(() => {
    const map = {
      ext_boost: { method: "POST", path: "/api/social/boost", desc: "Third-party & partner endpoint (CORS enabled, no API key required). Pass only offerId — backend finds Meta Post ID automatically." },
      int_boost: { method: "POST", path: "/api/social/boost", desc: "Platform endpoint (pass offerId — backend auto-finds Meta Post ID)." },
      list_boosts: { method: "GET", path: `/api/social/boost?offerId=${sampleOfferId}`, desc: "List running, paused, dry-run & failed ads." },
      update_boost: { method: "PATCH", path: "/api/social/boost/BOOST-123456", desc: "Pause, activate, rename, or update budget/end date on Meta." },
      offers_ads: { method: "GET", path: "/api/social/offers-ads?role=admin", desc: "Fetch all stores, offers, captured FB/IG Meta post IDs & running ads." },
    };
    return map[apiEndpointKey];
  }, [apiEndpointKey, sampleOfferId]);

  const generatedSnippet = useMemo(() => {
    const url = `${apiOrigin}${activeEndpointMeta.path}`;
    const bodyObj =
      apiEndpointKey === "update_boost"
        ? { metaStatus: "PAUSED", dailyBudget: 20 }
        : apiPayloadObj;
    const isGet = activeEndpointMeta.method === "GET";
    const jsonStr = JSON.stringify(bodyObj, null, 2);

    if (apiSnippetLang === "json") {
      return isGet ? JSON.stringify({ note: "GET request — no JSON body required", queryExample: url }, null, 2) : jsonStr;
    }
    if (apiSnippetLang === "curl") {
      if (isGet) {
        return `curl -X GET "${url}"`;
      }
      return `curl -X ${activeEndpointMeta.method} "${url}" \\\n  -H "Content-Type: application/json" \\\n  -d '${jsonStr}'`;
    }
    if (isGet) {
      return `const res = await fetch("${url}");\nconst data = await res.json();\nconsole.log(data);`;
    }
    return `const res = await fetch("${url}", {\n  method: "${activeEndpointMeta.method}",\n  headers: {\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify(${jsonStr}),\n});\nconst data = await res.json();\nconsole.log(data);`;
  }, [apiOrigin, activeEndpointMeta, apiEndpointKey, apiPayloadObj, apiSnippetLang]);

  return (
    <div className={`${compact ? "" : "pb-12"} text-slate-900`}>
      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[140] flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-semibold animate-in fade-in slide-in-from-top-2 ${
            toast.type === "error"
              ? "bg-red-600 text-white border-red-700"
              : toast.type === "info"
              ? "bg-[#0B2830] text-white border-cyan-500/40"
              : "bg-emerald-600 text-white border-emerald-700"
          }`}
        >
          <span>{toast.msg}</span>
          <button onClick={() => setToast(null)} className="opacity-75 hover:opacity-100">
            <FaTimes size={12} />
          </button>
        </div>
      )}

      {/* Clean Executive Header */}
      {!compact && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 md:p-7 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF5722] to-orange-400 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
                <FaRocket size={20} />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  {mode === "admin" ? "Offers & Meta Ads Hub" : "My Offers & Boost Ads"}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  {mode === "admin"
                    ? "See running ads at a glance, publish new boosts in seconds, and manage all stores under your account."
                    : `Track your published Facebook & Instagram offers, see active ads, and launch boosts for ${storeName || "your store"}.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                onClick={fetchData}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-bold transition"
              >
                <FaSyncAlt size={12} className={loading ? "animate-spin" : ""} /> Refresh
              </button>
              <button
                onClick={() => openBoostModal()}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF5722] to-[#F4511E] hover:brightness-105 text-white text-sm font-bold shadow-md shadow-orange-500/25 transition"
              >
                <FaRocket size={13} /> New Ad Boost
              </button>
            </div>
          </div>

          {/* Crisp KPI Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-6">
            {mode === "admin" && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Stores</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.totalStores}</p>
              </div>
            )}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Offers</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.totalOffers}</p>
            </div>
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Running Ads
              </p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">{summary.activeBoosts}</p>
              <p className="text-[11px] text-emerald-600/80 mt-0.5">{runningOffersCount} offers live</p>
            </div>
            <div className="rounded-2xl bg-cyan-50/70 border border-cyan-200/80 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-800">Ready to Boost</p>
              <p className="text-2xl font-extrabold text-cyan-800 mt-1">{readyOffersCount}</p>
              <p className="text-[11px] text-cyan-700/80 mt-0.5">{summary.withMetaPostIdCount} have Meta ID</p>
            </div>
            <div className="rounded-2xl bg-amber-50/60 border border-amber-200/80 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Needs Attention</p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {summary.failedPostsCount + summary.failedBoosts}
              </p>
              <p className="text-[11px] text-amber-700/80 mt-0.5">
                {summary.failedPostsCount} posts • {summary.failedBoosts} ads
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs & Filters */}
      <div className="flex flex-col gap-3 mb-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex bg-slate-100 p-1 rounded-2xl border border-slate-200/70 self-start">
            <button
              onClick={() => setActiveTab("offers")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                activeTab === "offers" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FaTag size={12} /> Offers &amp; Posts
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">{items.length}</span>
            </button>
            <button
              onClick={() => setActiveTab("ads")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                activeTab === "ads" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FaRocket size={12} /> Ads Manager
              {summary.activeBoosts > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-extrabold">
                  {summary.activeBoosts} live
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("api")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                activeTab === "api" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FaCode size={12} /> API &amp; 3rd-Party
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mode === "admin" && !defaultStoreId && (
              <div className="relative flex items-center">
                <FaStore size={12} className="absolute left-3 text-slate-400 pointer-events-none" />
                <select
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="pl-8 pr-3 py-2 text-xs font-bold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                >
                  <option value="">All Stores ({stores.length})</option>
                  {stores.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.storeName} {s.hasAdAccount ? "✓ Ads" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="relative">
              <FaSearch size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search offer ID, name, post ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-white w-56 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
              />
            </div>

            {activeTab === "offers" && (
              <div className="inline-flex bg-white border border-slate-200 rounded-xl p-0.5">
                <button
                  onClick={() => setViewLayout("cards")}
                  className={`p-2 rounded-lg transition ${viewLayout === "cards" ? "bg-[#0B2830] text-white" : "text-slate-500 hover:text-slate-900"}`}
                  title="Card View"
                >
                  <FaThLarge size={12} />
                </button>
                <button
                  onClick={() => setViewLayout("table")}
                  className={`p-2 rounded-lg transition ${viewLayout === "table" ? "bg-[#0B2830] text-white" : "text-slate-500 hover:text-slate-900"}`}
                  title="Table View"
                >
                  <FaList size={12} />
                </button>
              </div>
            )}

            {compact && (
              <button
                onClick={() => openBoostModal()}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#FF5722] text-white text-xs font-bold rounded-xl hover:bg-[#F4511E] shadow-sm"
              >
                <FaRocket size={11} /> New Ad
              </button>
            )}
          </div>
        </div>

        {/* Quick Status Chips */}
        {activeTab === "offers" && (
          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                { id: "all", label: "All Offers", count: items.length },
                { id: "running", label: "Running Ads", count: runningOffersCount, dot: "bg-emerald-500" },
                { id: "ready", label: "Ready to Boost", count: readyOffersCount, dot: "bg-cyan-500" },
                { id: "paused", label: "Paused Ads", count: items.filter((i) => i.boosts.some((b) => b.status === "paused")).length, dot: "bg-amber-500" },
                { id: "missing", label: "Not Posted Yet", count: items.filter((i) => !i.hasMetaPostId).length },
                { id: "failed", label: "Errors", count: items.filter((i) => i.hasFailedPost || i.failedBoostsCount > 0).length, dot: "bg-red-500" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                onClick={() => setQuickFilter(chip.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  quickFilter === chip.id
                    ? "bg-[#0B2830] text-white border-[#0B2830]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {"dot" in chip && chip.dot && <span className={`w-1.5 h-1.5 rounded-full ${chip.dot}`} />}
                {chip.label}
                <span className={`text-[10px] ${quickFilter === chip.id ? "text-cyan-200" : "text-slate-400"}`}>
                  {chip.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {activeTab === "ads" && (
          <div className="flex items-center gap-2 flex-wrap">
            {["all", "active", "paused", "dry_run", "failed"].map((st) => (
              <button
                key={st}
                onClick={() => setBoostStatusFilter(st)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border capitalize transition ${
                  boostStatusFilter === st
                    ? "bg-[#0B2830] text-white border-[#0B2830]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {st === "dry_run" ? "Dry Run" : st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-16 flex flex-col items-center justify-center text-slate-500">
          <FaSpinner size={24} className="animate-spin text-[#FF5722] mb-3" />
          <p className="text-sm font-semibold">Loading your offers, Meta posts &amp; running ads...</p>
        </div>
      ) : activeTab === "offers" ? (
        filteredItems.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <FaTag size={22} />
            </div>
            <p className="font-extrabold text-slate-800 text-base">No offers match this filter</p>
            <p className="text-xs text-slate-500 mt-1">
              Publish an offer to Instagram or Facebook, or switch filters to see more offers.
            </p>
          </div>
        ) : viewLayout === "cards" ? (
          /* ─── CLEAN VISUAL CARD GRID ─── */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredItems.map((item) => {
              const preview = getPreviewMedia(item);
              const activeBoost = item.boosts.find((b) => b.status === "active");
              const pausedBoost = !activeBoost ? item.boosts.find((b) => b.status === "paused") : null;
              const failedBoost = !activeBoost && !pausedBoost ? item.boosts.find((b) => b.status === "failed") : null;
              const headlineBoost = activeBoost || pausedBoost || failedBoost || item.boosts[0] || null;

              return (
                <div
                  key={item._id}
                  className={`bg-white rounded-3xl border shadow-sm hover:shadow-md transition overflow-hidden flex flex-col ${
                    activeBoost ? "border-emerald-300 ring-1 ring-emerald-200/60" : "border-slate-200/90"
                  }`}
                >
                  {/* Top Media / Running Ad Ribbon */}
                  <div className="relative h-36 bg-gradient-to-br from-[#0B2830] via-[#123D47] to-[#1A5D68] overflow-hidden shrink-0">
                    {preview?.url ? (
                      preview.type === "video" || /\.mp4(\?|$)/i.test(preview.url) ? (
                        <video src={preview.url} className="w-full h-full object-cover opacity-85" muted playsInline />
                      ) : (
                        <img src={preview.url} alt={item.offerName} className="w-full h-full object-cover opacity-90" />
                      )
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/25">
                        <FaVideo size={32} />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />

                    {/* Top Left: Offer ID */}
                    <button
                      onClick={() => copyText(item.offerId, `Offer ID ${item.offerId}`)}
                      className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 text-slate-900 text-[11px] font-extrabold shadow-sm hover:bg-white"
                      title="Copy Offer ID"
                    >
                      #{item.offerId} <FaCopy size={9} className="text-slate-400" />
                    </button>

                    {/* Top Right: Live Running Ad Pill */}
                    {activeBoost ? (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold uppercase tracking-wide shadow-md">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> Running Ad
                      </span>
                    ) : pausedBoost ? (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold uppercase tracking-wide shadow-md">
                        <FaPause size={8} /> Ad Paused
                      </span>
                    ) : item.hasMetaPostId ? (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/90 text-white text-[10px] font-bold shadow-sm">
                        Ready to Boost
                      </span>
                    ) : null}

                    {/* Bottom overlay: Offer title */}
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <h3 className="font-extrabold text-base leading-snug truncate">{item.offerName}</h3>
                      <div className="flex items-center justify-between text-[11px] text-white/80 mt-0.5">
                        <span>{new Date(item.startDate).toLocaleDateString()} – {new Date(item.endDate).toLocaleDateString()}</span>
                        {mode === "admin" && item.store?.storeName && (
                          <span className="inline-flex items-center gap-1 bg-white/15 backdrop-blur px-2 py-0.5 rounded-full font-semibold">
                            <FaStore size={9} /> {item.store.storeName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 flex-1 flex flex-col gap-3">
                    {/* Prominent Ad Status Strip when post has an Ad */}
                    {headlineBoost && (
                      <div
                        className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
                          headlineBoost.status === "active"
                            ? "bg-emerald-50 border-emerald-200"
                            : headlineBoost.status === "paused"
                            ? "bg-amber-50 border-amber-200"
                            : headlineBoost.status === "failed"
                            ? "bg-red-50 border-red-200"
                            : "bg-indigo-50 border-indigo-200"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {headlineBoost.channel === "facebook" ? (
                              <FaFacebook className="text-[#1877F2] shrink-0" size={12} />
                            ) : (
                              <FaInstagram className="text-[#E4405F] shrink-0" size={12} />
                            )}
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              {headlineBoost.status === "active"
                                ? "Ad Live"
                                : headlineBoost.status === "paused"
                                ? "Ad Paused"
                                : headlineBoost.status === "failed"
                                ? "Ad Failed"
                                : "Dry Run Ready"}
                            </span>
                            {item.boostsCount > 1 && (
                              <span className="text-[10px] font-bold text-slate-500">+{item.boostsCount - 1} more</span>
                            )}
                          </div>
                          <p className="text-[11px] font-semibold text-slate-600 mt-0.5 truncate">
                            {currencySymbol(headlineBoost.currency)}
                            {headlineBoost.budgetType === "lifetime" ? headlineBoost.lifetimeBudget : headlineBoost.dailyBudget}
                            /{headlineBoost.budgetType === "lifetime" ? "total" : "day"}
                            {headlineBoost.errorMessage ? ` • ${headlineBoost.errorMessage}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {headlineBoost.metaCampaignId && (
                            <button
                              onClick={() => handleToggleBoostStatus(headlineBoost)}
                              disabled={updatingBoostId === headlineBoost._id}
                              className={`p-2 rounded-xl border text-xs font-bold transition ${
                                headlineBoost.status === "active"
                                  ? "bg-white border-amber-300 text-amber-700 hover:bg-amber-100"
                                  : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                              }`}
                              title={headlineBoost.status === "active" ? "Pause Ad" : "Activate Ad"}
                            >
                              {updatingBoostId === headlineBoost._id ? (
                                <FaSpinner size={10} className="animate-spin" />
                              ) : headlineBoost.status === "active" ? (
                                <FaPause size={10} />
                              ) : (
                                <FaPlay size={10} />
                              )}
                            </button>
                          )}
                          <button
                            onClick={() =>
                              setInspectData({
                                title: `Ad Details — ${headlineBoost.boostId}`,
                                subtitle: `${headlineBoost.campaignName} (${headlineBoost.status})`,
                                payload: headlineBoost,
                                isError: headlineBoost.status === "failed",
                              })
                            }
                            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Inspect Ad / Error"
                          >
                            <FaEye size={10} />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Compact Channel Meta Post ID Strips */}
                    <div className="space-y-2">
                      {(["facebook", "instagram"] as const).map((ch) => {
                        const info = ch === "facebook" ? item.facebookPost : item.instagramPost;
                        const Icon = ch === "facebook" ? FaFacebook : FaInstagram;
                        const color = ch === "facebook" ? "text-[#1877F2]" : "text-[#E4405F]";
                        return (
                          <div
                            key={ch}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Icon className={`${color} shrink-0`} size={14} />
                              {!info ? (
                                <span className="text-slate-400 italic text-[11px]">Not posted</span>
                              ) : info.metaPostId ? (
                                <button
                                  onClick={() => copyText(info.metaPostId!, `${ch} Post ID`)}
                                  className="font-mono text-[11px] font-bold text-slate-700 hover:text-cyan-700 truncate flex items-center gap-1"
                                  title={info.metaPostId}
                                >
                                  <span className="truncate">{info.metaPostId}</span>
                                  <FaCopy size={9} className="shrink-0 opacity-60" />
                                </button>
                              ) : info.errorMessage ? (
                                <button
                                  onClick={() =>
                                    setInspectData({
                                      title: `${ch.toUpperCase()} Error — Offer #${item.offerId}`,
                                      payload: info.metaError || { error: info.errorMessage },
                                      isError: true,
                                    })
                                  }
                                  className="text-red-600 text-[11px] font-semibold truncate hover:underline"
                                >
                                  Failed: {info.errorMessage}
                                </button>
                              ) : (
                                <span className="text-amber-600 text-[11px] font-semibold capitalize">{info.status}</span>
                              )}
                            </div>

                            {info?.socialPostId && !info.metaPostId && (info.status === "failed" || info.status === "scheduled") ? (
                              <button
                                onClick={() => handleRetryPublish(info.socialPostId!, ch)}
                                disabled={retryingPostId === info.socialPostId}
                                className="shrink-0 inline-flex items-center gap-1 text-[10px] font-extrabold text-cyan-700 hover:text-cyan-900 bg-cyan-50 border border-cyan-200 px-2 py-1 rounded-lg"
                              >
                                {retryingPostId === info.socialPostId ? <FaSpinner size={9} className="animate-spin" /> : <FaPaperPlane size={9} />}
                                {info.status === "failed" ? "Retry" : "Publish"}
                              </button>
                            ) : info?.metaPostId ? (
                              <FaCheckCircle size={12} className="text-emerald-500 shrink-0" />
                            ) : null}
                          </div>
                        );
                      })}
                    </div>

                    {/* Footer Action */}
                    <div className="mt-auto pt-2 flex items-center gap-2">
                      <button
                        onClick={() => openBoostModal(item)}
                        className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-extrabold transition shadow-sm ${
                          activeBoost
                            ? "bg-[#0B2830] hover:bg-[#13424E] text-white"
                            : "bg-[#FF5722] hover:bg-[#F4511E] text-white shadow-orange-500/20"
                        }`}
                      >
                        <FaRocket size={11} />
                        {activeBoost ? "Boost Again / New Ad" : "Boost / Publish Ad"}
                      </button>
                      <button
                        onClick={() =>
                          setInspectData({
                            title: `Offer #${item.offerId}`,
                            subtitle: item.offerName,
                            payload: item,
                          })
                        }
                        className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
                        title="View JSON"
                      >
                        <FaCode size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ─── CLEAN TABLE VIEW ─── */
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-3.5 px-4">Offer</th>
                    {mode === "admin" && <th className="py-3.5 px-4">Store</th>}
                    <th className="py-3.5 px-4">Facebook ID</th>
                    <th className="py-3.5 px-4">Instagram ID</th>
                    <th className="py-3.5 px-4">Running Ad</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredItems.map((item) => {
                    const activeBoost = item.boosts.find((b) => b.status === "active");
                    const topBoost = activeBoost || item.boosts[0] || null;
                    return (
                      <tr key={item._id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4">
                          <code className="text-[11px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200 px-1.5 py-0.5 rounded">
                            #{item.offerId}
                          </code>
                          <p className="font-bold text-slate-900 text-xs mt-1">{item.offerName}</p>
                        </td>
                        {mode === "admin" && (
                          <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">{item.store?.storeName || "Store"}</td>
                        )}
                        <td className="py-3.5 px-4 text-xs font-mono">
                          {item.facebookPost?.metaPostId ? (
                            <span className="text-blue-700 font-semibold">{item.facebookPost.metaPostId}</span>
                          ) : (
                            <span className="text-slate-400">{item.facebookPost?.status || "—"}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono">
                          {item.instagramPost?.metaPostId ? (
                            <span className="text-pink-700 font-semibold">{item.instagramPost.metaPostId}</span>
                          ) : (
                            <span className="text-slate-400">{item.instagramPost?.status || "—"}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {!topBoost ? (
                            <span className="text-xs text-slate-400">No ad</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClass(topBoost.status)}`}>
                                {topBoost.status === "active" ? "● Running" : topBoost.status}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-600">
                                {currencySymbol(topBoost.currency)}
                                {topBoost.budgetType === "lifetime" ? topBoost.lifetimeBudget : topBoost.dailyBudget}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => openBoostModal(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF5722] hover:bg-[#F4511E] text-white text-xs font-bold"
                          >
                            <FaRocket size={10} /> Boost Ad
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : activeTab === "ads" ? (
        /* ─── ADS MANAGER TAB ─── */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                  <th className="py-3.5 px-4">Ad / Campaign</th>
                  <th className="py-3.5 px-4">Offer &amp; Meta Post</th>
                  {mode === "admin" && <th className="py-3.5 px-4">Store</th>}
                  <th className="py-3.5 px-4">Budget &amp; Goal</th>
                  <th className="py-3.5 px-4">Status &amp; Meta IDs</th>
                  <th className="py-3.5 px-4 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBoosts.length === 0 ? (
                  <tr>
                    <td colSpan={mode === "admin" ? 6 : 5} className="py-16 text-center text-slate-400">
                      <FaRocket size={26} className="mx-auto mb-2 opacity-40" />
                      <p className="font-bold text-slate-600">No ads yet</p>
                      <p className="text-xs mt-1">Launch your first ad boost from any offer card or click &ldquo;New Ad Boost&rdquo;.</p>
                    </td>
                  </tr>
                ) : (
                  filteredBoosts.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-1.5">
                          <code className="text-[11px] font-bold bg-slate-100 px-2 py-0.5 rounded">{b.boostId}</code>
                          {b.channel === "facebook" ? (
                            <FaFacebook className="text-[#1877F2]" size={13} />
                          ) : (
                            <FaInstagram className="text-[#E4405F]" size={13} />
                          )}
                          {b.externalSource && b.externalSource !== "platform" && (
                            <span className="text-[9px] font-bold bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">
                              3P
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-900 text-xs mt-1">{b.campaignName}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{new Date(b.createdAt).toLocaleString()}</p>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="text-xs font-bold text-cyan-800">Offer #{b.offerId}</div>
                        <div className="text-[11px] font-mono text-slate-600 truncate max-w-[170px]">{b.metaPostId || "—"}</div>
                      </td>
                      {mode === "admin" && (
                        <td className="py-3.5 px-4 align-top text-xs font-semibold text-slate-700">
                          {b.store?.storeName ||
                            (typeof b.storeUserId === "object" ? b.storeUserId?.storeName || b.storeUserId?.username : "Store")}
                        </td>
                      )}
                      <td className="py-3.5 px-4 align-top">
                        <p className="text-xs font-extrabold text-slate-900">
                          {currencySymbol(b.currency)}
                          {b.budgetType === "lifetime" ? b.lifetimeBudget : b.dailyBudget}
                          <span className="text-slate-400 font-medium"> / {b.budgetType}</span>
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{b.objective.replace("OUTCOME_", "")}</p>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-[240px]">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClass(b.status)}`}>
                          {b.status === "active" && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                          {b.status === "active" ? "Running" : b.status}
                        </span>
                        {b.metaCampaignId && <p className="text-[10px] font-mono text-emerald-700 mt-1">Camp: {b.metaCampaignId}</p>}
                        {b.errorMessage && (
                          <button
                            onClick={() =>
                              setInspectData({
                                title: `Ad Error — ${b.boostId}`,
                                subtitle: `Step: ${b.failedStep || "unknown"}`,
                                payload: b.metaError || { error: b.errorMessage },
                                isError: true,
                              })
                            }
                            className="text-[11px] text-red-600 font-semibold hover:underline truncate block max-w-[220px] mt-1"
                          >
                            {b.errorMessage}
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {b.metaCampaignId && (
                            <button
                              onClick={() => handleToggleBoostStatus(b)}
                              disabled={updatingBoostId === b._id}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 ${
                                b.status === "active"
                                  ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              }`}
                            >
                              {updatingBoostId === b._id ? (
                                <FaSpinner size={10} className="animate-spin" />
                              ) : b.status === "active" ? (
                                <><FaPause size={9} /> Pause</>
                              ) : (
                                <><FaPlay size={9} /> Resume</>
                              )}
                            </button>
                          )}
                          <button
                            onClick={() =>
                              setInspectData({
                                title: `Ad Record — ${b.boostId}`,
                                subtitle: `Offer #${b.offerId}`,
                                payload: b,
                                isError: b.status === "failed",
                              })
                            }
                            className="p-2 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-lg"
                          >
                            <FaEye size={11} />
                          </button>
                          <button
                            onClick={() => handleDeleteBoost(b)}
                            disabled={updatingBoostId === b._id}
                            className="p-2 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <FaTrash size={11} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ─── API & THIRD-PARTY INTEGRATION TAB ─── */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-extrabold text-slate-900">Platform &amp; Third-Party Boost API</h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <FaShieldAlt size={9} /> CORS Enabled
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  No API Key Required
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Use the exact same API from this platform or any external/third-party system. Just pass <code className="bg-slate-100 px-1 rounded font-bold">offerId</code> — our backend automatically finds the real Facebook/Instagram Meta Post ID. All other ad options are optional.
              </p>
            </div>
            <button
              onClick={() => copyText(generatedSnippet, "API snippet")}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B2830] hover:bg-[#13424E] text-white rounded-xl text-xs font-bold shrink-0"
            >
              <FaCopy size={11} /> Copy Snippet
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                { key: "ext_boost", label: "POST /api/social/boost" },
                { key: "int_boost", label: "POST Boost (Full)" },
                { key: "list_boosts", label: "GET List Ads" },
                { key: "update_boost", label: "PATCH Pause/Budget" },
                { key: "offers_ads", label: "GET Offers & IDs" },
              ] as const
            ).map((ep) => (
              <button
                key={ep.key}
                onClick={() => setApiEndpointKey(ep.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  apiEndpointKey === ep.key
                    ? "bg-[#FF5722] text-white border-[#FF5722]"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {ep.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between flex-wrap gap-3 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#0B2830] text-cyan-200 font-mono font-bold text-[11px]">
                {activeEndpointMeta.method}
              </span>
              <code className="font-mono font-bold text-slate-800">{activeEndpointMeta.path}</code>
              <span className="text-slate-500 hidden md:inline">— {activeEndpointMeta.desc}</span>
            </div>
            <div className="flex items-center gap-2">
              {(apiEndpointKey === "ext_boost" || apiEndpointKey === "int_boost") && (
                <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5">
                  <button
                    onClick={() => setApiPayloadMode("minimal")}
                    className={`px-2 py-1 rounded text-[11px] font-bold ${apiPayloadMode === "minimal" ? "bg-cyan-600 text-white" : "text-slate-600"}`}
                  >
                    Minimal
                  </button>
                  <button
                    onClick={() => setApiPayloadMode("full")}
                    className={`px-2 py-1 rounded text-[11px] font-bold ${apiPayloadMode === "full" ? "bg-cyan-600 text-white" : "text-slate-600"}`}
                  >
                    All Options
                  </button>
                </div>
              )}
              <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5">
                {(["curl", "js", "json"] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setApiSnippetLang(l)}
                    className={`px-2 py-1 rounded text-[11px] font-bold uppercase ${apiSnippetLang === l ? "bg-[#0B2830] text-white" : "text-slate-600"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <pre className="bg-[#0B2830] text-cyan-100 rounded-2xl p-5 text-xs overflow-x-auto font-mono leading-relaxed">
            {generatedSnippet}
          </pre>
        </div>
      )}

      {/* Orphan Posts Footnote */}
      {!loading && activeTab === "offers" && orphanPosts.length > 0 && (
        <div className="mt-6 bg-white rounded-3xl border border-slate-200 p-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
            Unlinked Legacy Social Posts ({orphanPosts.length})
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {orphanPosts.slice(0, 6).map((p) => (
              <div key={p._id} className="rounded-2xl border border-slate-200 p-3 text-xs space-y-1.5 bg-slate-50/60">
                <div className="flex items-center justify-between">
                  <span className="font-bold capitalize flex items-center gap-1">
                    {p.channel === "facebook" ? <FaFacebook className="text-[#1877F2]" /> : <FaInstagram className="text-[#E4405F]" />}
                    {p.channel}
                  </span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusPillClass(p.status)}`}>
                    {p.status}
                  </span>
                </div>
                <p className="text-slate-600 line-clamp-1">{p.message}</p>
                <div className="flex items-center justify-between pt-1">
                  <code className="text-[10px] text-slate-500 truncate max-w-[140px]">{p.realMetaPostId || p.externalPostId || "No ID"}</code>
                  {p.realMetaPostId ? (
                    <button
                      onClick={() => {
                        setBoostTargetOffer(null);
                        setBoostForm((prev) => ({
                          ...prev,
                          offerId: p.offerId || "",
                          storeUserId: p.storeUserId,
                          channels: [p.channel],
                          metaPostIdOverride: p.realMetaPostId,
                          campaignName: `Boost ${p.channel.toUpperCase()}`,
                        }));
                        setBoostResponse(null);
                        setBoostModalOpen(true);
                      }}
                      className="text-[10px] font-extrabold text-[#FF5722] hover:underline"
                    >
                      Boost →
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── FRIENDLY 2-COLUMN BOOST AD MODAL ─── */}
      {boostModalOpen && (
        <div className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 md:p-6">
          <div className="bg-slate-50 rounded-3xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF5722] to-orange-400 text-white flex items-center justify-center shadow-md shadow-orange-500/20">
                  <FaRocket size={15} />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Publish Post Boost Ad</h2>
                  <p className="text-xs text-slate-500">Pick budget &amp; duration in seconds — all advanced Meta options are optional below.</p>
                </div>
              </div>
              <button onClick={() => setBoostModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl text-slate-500">
                <FaTimes size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitBoost} className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              {/* LEFT: Easy Guided Form */}
              <div className="lg:col-span-8 p-5 md:p-6 space-y-5">
                {/* 1. Offer & Channels */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">1. Offer &amp; Platforms</span>
                    {boostTargetOffer && (
                      <span className="text-xs font-bold text-slate-600 truncate max-w-[260px]">{boostTargetOffer.offerName}</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Offer ID</label>
                      <input
                        type="text"
                        placeholder="e.g. 482910"
                        value={boostForm.offerId}
                        onChange={(e) => setBoostForm({ ...boostForm, offerId: e.target.value })}
                        className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-400/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Ad Platforms</label>
                      <div className="grid grid-cols-2 gap-2">
                        {(["facebook", "instagram"] as const).map((ch) => {
                          const selected = boostForm.channels.includes(ch);
                          const hasId = ch === "facebook" ? Boolean(boostTargetOffer?.facebookPost?.metaPostId) : Boolean(boostTargetOffer?.instagramPost?.metaPostId);
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => toggleBoostChannel(ch)}
                              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
                                selected
                                  ? ch === "facebook"
                                    ? "bg-blue-50 border-blue-500 text-blue-700 ring-1 ring-blue-300"
                                    : "bg-pink-50 border-pink-500 text-pink-700 ring-1 ring-pink-300"
                                  : "bg-slate-50 border-slate-200 text-slate-500"
                              }`}
                            >
                              {ch === "facebook" ? <FaFacebook size={14} /> : <FaInstagram size={14} />}
                              <span className="capitalize">{ch}</span>
                              {boostTargetOffer && (hasId ? <FaCheckCircle size={11} className="text-emerald-500" /> : <FaExclamationTriangle size={10} className="text-amber-500" />)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Goal Picker */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <FaBullseye size={11} /> 2. What&apos;s Your Goal? <span className="text-[10px] font-medium lowercase text-slate-400">(optional)</span>
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {GOAL_CARDS.map((g) => {
                      const Icon = g.icon;
                      const active = boostForm.objective === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setBoostForm({ ...boostForm, objective: g.id, optimizationGoal: g.defaultOpt })}
                          className={`text-left p-3 rounded-2xl border transition ${
                            active
                              ? "border-[#FF5722] bg-orange-50/70 ring-1 ring-orange-300 shadow-sm"
                              : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className={`w-7 h-7 rounded-lg border flex items-center justify-center ${g.color}`}>
                              <Icon size={12} />
                            </span>
                            {active && <FaCheck size={11} className="text-[#FF5722]" />}
                          </div>
                          <p className="text-xs font-extrabold text-slate-900">{g.label}</p>
                          <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{g.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Convenient Budget & Duration Selector */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">3. Budget &amp; Duration</span>
                    <div className="inline-flex bg-slate-100 p-0.5 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setBoostForm({ ...boostForm, budgetType: "daily" })}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${boostForm.budgetType === "daily" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                      >
                        Daily Budget
                      </button>
                      <button
                        type="button"
                        onClick={() => setBoostForm({ ...boostForm, budgetType: "lifetime" })}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${boostForm.budgetType === "lifetime" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                      >
                        Lifetime Total
                      </button>
                    </div>
                  </div>

                  {/* Quick Budget Chips */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {BUDGET_PRESETS.map((preset) => {
                      const val = boostForm.budgetType === "lifetime" ? preset * 7 : preset;
                      const isSel = Number(boostForm.budgetAmount) === val;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setBoostForm({ ...boostForm, budgetAmount: String(val) })}
                          className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition ${
                            isSel
                              ? "bg-[#0B2830] text-white border-[#0B2830]"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400"
                          }`}
                        >
                          {currencySymbol(boostForm.currency)}
                          {val}
                        </button>
                      );
                    })}
                    <div className="flex items-center gap-1.5 ml-auto">
                      <select
                        value={boostForm.currency}
                        onChange={(e) => setBoostForm({ ...boostForm, currency: e.target.value })}
                        className="px-2.5 py-2 border border-slate-300 rounded-xl text-xs font-bold bg-white"
                      >
                        {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={boostForm.budgetAmount}
                        onChange={(e) => setBoostForm({ ...boostForm, budgetAmount: e.target.value })}
                        className="w-24 px-3 py-2 border border-slate-300 rounded-xl text-sm font-extrabold text-slate-900 bg-white"
                      />
                    </div>
                  </div>

                  {/* Smooth Budget Slider */}
                  <input
                    type="range"
                    min={boostForm.budgetType === "lifetime" ? 20 : 2}
                    max={boostForm.budgetType === "lifetime" ? 2000 : 250}
                    step={boostForm.budgetType === "lifetime" ? 10 : 1}
                    value={Math.min(Number(boostForm.budgetAmount) || 10, boostForm.budgetType === "lifetime" ? 2000 : 250)}
                    onChange={(e) => setBoostForm({ ...boostForm, budgetAmount: e.target.value })}
                    className="w-full accent-[#FF5722] cursor-pointer"
                  />

                  {/* Duration Chips */}
                  <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-600 mr-1">Duration:</span>
                      {DURATION_PRESETS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setBoostForm({ ...boostForm, durationDays: String(d), endTime: "" })}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            Number(boostForm.durationDays) === d && !boostForm.endTime
                              ? "bg-cyan-600 text-white border-cyan-600"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {d} days
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setBoostForm({ ...boostForm, showCustomDates: !boostForm.showCustomDates })}
                      className="text-xs font-bold text-cyan-700 hover:underline"
                    >
                      {boostForm.showCustomDates ? "Hide dates" : "Custom dates"}
                    </button>
                  </div>

                  {boostForm.showCustomDates && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Start Time (optional)</label>
                        <input
                          type="datetime-local"
                          value={boostForm.startTime}
                          onChange={(e) => setBoostForm({ ...boostForm, startTime: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">End Time (optional)</label>
                        <input
                          type="datetime-local"
                          value={boostForm.endTime}
                          onChange={(e) => setBoostForm({ ...boostForm, endTime: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Quick Audience */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">4. Audience <span className="text-[10px] font-medium lowercase text-slate-400">(optional)</span></span>
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={boostForm.advantageAudience}
                        onChange={(e) => setBoostForm({ ...boostForm, advantageAudience: e.target.checked })}
                        className="accent-cyan-600 rounded"
                      />
                      Advantage+ Audience
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Countries (ISO)</label>
                      <input
                        type="text"
                        placeholder="AU, IN, US"
                        value={boostForm.countries}
                        onChange={(e) => setBoostForm({ ...boostForm, countries: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Min Age</label>
                        <input
                          type="number"
                          min="13"
                          max="65"
                          value={boostForm.ageMin}
                          onChange={(e) => setBoostForm({ ...boostForm, ageMin: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Max Age</label>
                        <input
                          type="number"
                          min="13"
                          max="65"
                          value={boostForm.ageMax}
                          onChange={(e) => setBoostForm({ ...boostForm, ageMax: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Gender</label>
                      <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-xl">
                        {[{ id: "all", label: "All" }, { id: "male", label: "Men" }, { id: "female", label: "Women" }].map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setBoostForm({ ...boostForm, genders: g.id })}
                            className={`py-1.5 rounded-lg text-[11px] font-bold ${boostForm.genders === g.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. Collapsible Optional Advanced Settings (100% of Meta fields) */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 px-1 pt-1">
                    <FaSlidersH size={11} /> Optional Advanced Ad Settings (All Optional)
                  </div>

                  {/* Accordion A: Detailed Targeting & Geo */}
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion("targeting")}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <span>Detailed Targeting, Geo Pin &amp; Custom Audiences</span>
                      {openAccordions.targeting ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                    </button>
                    {openAccordions.targeting && (
                      <div className="p-5 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Interests (IDs or names, comma-separated)</label>
                          <input type="text" placeholder="Retail, Shopping, Fashion" value={boostForm.interests} onChange={(e) => setBoostForm({ ...boostForm, interests: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Behaviors (IDs, comma-separated)</label>
                          <input type="text" value={boostForm.behaviors} onChange={(e) => setBoostForm({ ...boostForm, behaviors: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Regions (Meta keys)</label>
                          <input type="text" value={boostForm.regions} onChange={(e) => setBoostForm({ ...boostForm, regions: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Cities (Meta keys)</label>
                          <input type="text" value={boostForm.cities} onChange={(e) => setBoostForm({ ...boostForm, cities: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">ZIP / Postal Codes</label>
                          <input type="text" value={boostForm.zips} onChange={(e) => setBoostForm({ ...boostForm, zips: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Locales (Meta numeric IDs)</label>
                          <input type="text" placeholder="e.g. 6, 24" value={boostForm.locales} onChange={(e) => setBoostForm({ ...boostForm, locales: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Latitude</label>
                            <input type="text" placeholder="-33.8688" value={boostForm.latitude} onChange={(e) => setBoostForm({ ...boostForm, latitude: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Longitude</label>
                            <input type="text" placeholder="151.2093" value={boostForm.longitude} onChange={(e) => setBoostForm({ ...boostForm, longitude: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Radius</label>
                            <input type="number" value={boostForm.radius} onChange={(e) => setBoostForm({ ...boostForm, radius: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Unit</label>
                            <select value={boostForm.distanceUnit} onChange={(e) => setBoostForm({ ...boostForm, distanceUnit: e.target.value as any })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                              <option value="kilometer">km</option>
                              <option value="mile">mile</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Custom Audience IDs</label>
                          <input type="text" value={boostForm.customAudiences} onChange={(e) => setBoostForm({ ...boostForm, customAudiences: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Excluded Audience IDs</label>
                          <input type="text" value={boostForm.excludedCustomAudiences} onChange={(e) => setBoostForm({ ...boostForm, excludedCustomAudiences: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block font-bold text-slate-600 mb-1">Raw Targeting JSON Override</label>
                          <textarea rows={2} placeholder='{"geo_locations":{"countries":["AU"]},"age_min":18,"age_max":55}' value={boostForm.rawTargetingJson} onChange={(e) => setBoostForm({ ...boostForm, rawTargetingJson: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-[11px]" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion B: Placements & Devices */}
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion("placements")}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <span>Placements &amp; Devices</span>
                      {openAccordions.placements ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                    </button>
                    {openAccordions.placements && (
                      <div className="p-5 pt-2 border-t border-slate-100 space-y-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1.5">Publisher Platforms</label>
                          <div className="flex gap-2 flex-wrap">
                            {PUBLISHER_PLATFORMS.map((p) => (
                              <button
                                key={p}
                                type="button"
                                onClick={() => toggleListValue("publisherPlatforms", p)}
                                className={`px-3 py-1.5 rounded-xl border font-bold capitalize ${boostForm.publisherPlatforms.includes(p) ? "bg-[#0B2830] text-white border-[#0B2830]" : "bg-slate-50 border-slate-200 text-slate-600"}`}
                              >
                                {p.replace("_", " ")}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Facebook Positions</label>
                            <input type="text" placeholder="feed, story, video_feeds" value={boostForm.facebookPositions} onChange={(e) => setBoostForm({ ...boostForm, facebookPositions: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Instagram Positions</label>
                            <input type="text" placeholder="stream, story, reels" value={boostForm.instagramPositions} onChange={(e) => setBoostForm({ ...boostForm, instagramPositions: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                          </div>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1.5">Device Platforms</label>
                          <div className="flex gap-2">
                            {DEVICE_PLATFORMS.map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => toggleListValue("devicePlatforms", d)}
                                className={`px-3 py-1.5 rounded-xl border font-bold capitalize ${boostForm.devicePlatforms.includes(d) ? "bg-cyan-600 text-white border-cyan-600" : "bg-slate-50 border-slate-200 text-slate-600"}`}
                              >
                                {d}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion C: Call To Action */}
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion("cta")}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <span>Call To Action Button (CTA)</span>
                      {openAccordions.cta ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                    </button>
                    {openAccordions.cta && (
                      <div className="p-5 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Button Type</label>
                          <select value={boostForm.ctaType} onChange={(e) => setBoostForm({ ...boostForm, ctaType: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            {CTA_TYPES.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Destination Link URL</label>
                          <input type="url" placeholder="https://yourstore.com/offer" value={boostForm.ctaLink} onChange={(e) => setBoostForm({ ...boostForm, ctaLink: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion D: Bidding, Optimization & Delivery */}
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion("delivery")}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <span>Bidding, Optimization, CBO &amp; Special Ad Categories</span>
                      {openAccordions.delivery ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                    </button>
                    {openAccordions.delivery && (
                      <div className="p-5 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Campaign Name</label>
                          <input type="text" value={boostForm.campaignName} onChange={(e) => setBoostForm({ ...boostForm, campaignName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Optimization Goal</label>
                          <select value={boostForm.optimizationGoal} onChange={(e) => setBoostForm({ ...boostForm, optimizationGoal: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            {OPTIMIZATION_GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Billing Event</label>
                          <select value={boostForm.billingEvent} onChange={(e) => setBoostForm({ ...boostForm, billingEvent: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            {BILLING_EVENTS.map((b) => <option key={b} value={b}>{b}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Buying Type</label>
                          <select value={boostForm.buyingType} onChange={(e) => setBoostForm({ ...boostForm, buyingType: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            <option value="AUCTION">AUCTION</option>
                            <option value="RESERVED">RESERVED</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Bid Strategy</label>
                          <select value={boostForm.bidStrategy} onChange={(e) => setBoostForm({ ...boostForm, bidStrategy: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            {BID_STRATEGIES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Bid Amount</label>
                          <input type="number" step="0.01" placeholder="Optional cap" value={boostForm.bidAmount} onChange={(e) => setBoostForm({ ...boostForm, bidAmount: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Destination Type</label>
                          <input type="text" placeholder="e.g. WEBSITE, MESSENGER" value={boostForm.destinationType} onChange={(e) => setBoostForm({ ...boostForm, destinationType: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Pacing Type</label>
                          <input type="text" placeholder="e.g. standard" value={boostForm.pacingType} onChange={(e) => setBoostForm({ ...boostForm, pacingType: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div className="flex items-end pb-2">
                          <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                            <input type="checkbox" checked={boostForm.useCampaignBudget} onChange={(e) => setBoostForm({ ...boostForm, useCampaignBudget: e.target.checked })} className="accent-[#FF5722]" />
                            Use Campaign Budget (CBO)
                          </label>
                        </div>
                        <div className="md:col-span-3 flex flex-wrap gap-2">
                          <span className="font-bold text-slate-500 mr-1">Special Categories:</span>
                          {SPECIAL_AD_CATS.map((cat) => (
                            <label key={cat} className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                              <input type="checkbox" checked={boostForm.specialAdCategories.includes(cat)} onChange={() => toggleListValue("specialAdCategories", cat)} />
                              {cat}
                            </label>
                          ))}
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Promoted Object JSON</label>
                          <textarea rows={2} placeholder='{"page_id":"..."}' value={boostForm.promotedObjectJson} onChange={(e) => setBoostForm({ ...boostForm, promotedObjectJson: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-[11px]" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Attribution Spec JSON</label>
                          <textarea rows={2} placeholder='[...]' value={boostForm.attributionSpecJson} onChange={(e) => setBoostForm({ ...boostForm, attributionSpecJson: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-[11px]" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Tracking Specs JSON</label>
                          <textarea rows={2} placeholder='[...]' value={boostForm.trackingSpecsJson} onChange={(e) => setBoostForm({ ...boostForm, trackingSpecsJson: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-[11px]" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion E: Overrides & Third-Party Tracking */}
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccordion("overrides")}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <span>Account Overrides, Raw Creative &amp; External Reference</span>
                      {openAccordions.overrides ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                    </button>
                    {openAccordions.overrides && (
                      <div className="p-5 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Ad Account ID Override</label>
                          <input type="text" placeholder="act_1234567890" value={boostForm.adAccountIdOverride} onChange={(e) => setBoostForm({ ...boostForm, adAccountIdOverride: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Access Token Override</label>
                          <input type="password" placeholder="EAAB..." value={boostForm.accessTokenOverride} onChange={(e) => setBoostForm({ ...boostForm, accessTokenOverride: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Meta Post ID Override</label>
                          <input type="text" placeholder="Leave blank to auto-find" value={boostForm.metaPostIdOverride} onChange={(e) => setBoostForm({ ...boostForm, metaPostIdOverride: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Budget Unit</label>
                          <select value={boostForm.budgetUnit} onChange={(e) => setBoostForm({ ...boostForm, budgetUnit: e.target.value as any })} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                            <option value="major">Major (dollars / rupees)</option>
                            <option value="minor">Minor (cents / paise)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">External Source (3rd-party)</label>
                          <input type="text" placeholder="e.g. partner_crm" value={boostForm.externalSource} onChange={(e) => setBoostForm({ ...boostForm, externalSource: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">External Reference ID</label>
                          <input type="text" placeholder="e.g. EXT-1001" value={boostForm.externalReferenceId} onChange={(e) => setBoostForm({ ...boostForm, externalReferenceId: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block font-bold text-slate-600 mb-1">Raw Creative JSON Override</label>
                          <textarea rows={2} placeholder='{"object_story_id":"..."}' value={boostForm.rawCreativeJson} onChange={(e) => setBoostForm({ ...boostForm, rawCreativeJson: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-[11px]" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT: Sticky Live Summary & Publish Panel */}
              <div className="lg:col-span-4 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 p-5 md:p-6 flex flex-col gap-4 lg:sticky lg:top-0 lg:max-h-[calc(94vh-73px)] lg:overflow-y-auto">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">Ad Summary</h3>
                  <div className="rounded-2xl bg-gradient-to-br from-[#0B2830] to-[#155E68] text-white p-5 space-y-3 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">Est. Total Spend</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15">
                        {boostForm.channels.length} channel{boostForm.channels.length > 1 ? "s" : ""}
                      </span>
                    </div>
                    <p className="text-3xl font-extrabold tracking-tight">
                      {currencySymbol(boostForm.currency)}
                      {estimatedTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-cyan-100/80">
                      {boostForm.budgetType === "daily"
                        ? `${currencySymbol(boostForm.currency)}${boostForm.budgetAmount || 0}/day × ${boostForm.durationDays || 1} days`
                        : `${currencySymbol(boostForm.currency)}${boostForm.budgetAmount || 0} lifetime budget`}
                    </p>

                    <div className="pt-3 border-t border-white/15 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-cyan-200/80">Offer ID</span>
                        <span className="font-mono font-bold">#{boostForm.offerId || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-cyan-200/80">Goal</span>
                        <span className="font-bold">{boostForm.objective.replace("OUTCOME_", "")}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-cyan-200/80">Audience</span>
                        <span className="font-bold">{boostForm.countries || "US"} • {boostForm.ageMin}-{boostForm.ageMax}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Launch Mode */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">Launch Status</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBoostForm({ ...boostForm, metaStatus: "PAUSED" })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${boostForm.metaStatus === "PAUSED" ? "bg-amber-50 border-amber-400 text-amber-800" : "border-slate-200 text-slate-500"}`}
                    >
                      Save Paused (Safe)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoostForm({ ...boostForm, metaStatus: "ACTIVE" })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${boostForm.metaStatus === "ACTIVE" ? "bg-emerald-50 border-emerald-500 text-emerald-800" : "border-slate-200 text-slate-500"}`}
                    >
                      Go Live Now
                    </button>
                  </div>
                </div>

                {/* Dry Run Toggle */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/80 border border-indigo-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={boostForm.dryRun}
                    onChange={(e) => setBoostForm({ ...boostForm, dryRun: e.target.checked })}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-indigo-900">Test Mode (Dry Run)</p>
                    <p className="text-[11px] text-indigo-700/80">Check Offer ID → Meta Post ID without spending money.</p>
                  </div>
                </label>

                {/* Primary Submit */}
                <button
                  type="submit"
                  disabled={boostSubmitting}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-[#FF5722] to-[#F4511E] hover:brightness-105 text-white text-sm font-extrabold shadow-lg shadow-orange-500/25 disabled:opacity-60 transition"
                >
                  {boostSubmitting ? <FaSpinner className="animate-spin" size={14} /> : <FaRocket size={13} />}
                  {boostSubmitting
                    ? "Publishing..."
                    : boostForm.dryRun
                    ? "Run Dry Test"
                    : boostForm.metaStatus === "ACTIVE"
                    ? "Publish Ad Live"
                    : "Create Paused Ad"}
                </button>

                {/* Inline Response / Meta Error */}
                {boostResponse && (
                  <div
                    className={`rounded-2xl p-3.5 border text-xs space-y-2 ${
                      boostResponse.success
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-red-50 border-red-200 text-red-900"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold flex items-center gap-1.5">
                        {boostResponse.success ? <FaCheckCircle className="text-emerald-600" /> : <FaExclamationTriangle className="text-red-600" />}
                        {boostResponse.success ? "Success" : "Error Response"}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(JSON.stringify(boostResponse, null, 2), "response JSON")}
                        className="text-[10px] font-bold underline"
                      >
                        Copy JSON
                      </button>
                    </div>
                    <p className="font-semibold leading-snug">{boostResponse.message || boostResponse.error}</p>
                    {boostResponse.metaError?.fbtraceId && (
                      <p className="text-[10px] font-mono opacity-80">fbtrace_id: {boostResponse.metaError.fbtraceId}</p>
                    )}
                    <pre className="bg-[#0B2830] text-cyan-100 rounded-xl p-2.5 max-h-44 overflow-auto text-[10px] font-mono">
                      {JSON.stringify(boostResponse, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── JSON / Error Inspector Modal ─── */}
      {inspectData && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectData(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-6 py-4 flex items-center justify-between text-white ${inspectData.isError ? "bg-red-600" : "bg-[#0B2830]"}`}>
              <div>
                <h3 className="font-extrabold text-base flex items-center gap-2">
                  {inspectData.isError ? <FaExclamationTriangle /> : <FaCode />}
                  {inspectData.title}
                </h3>
                {inspectData.subtitle && <p className="text-xs opacity-85 mt-0.5">{inspectData.subtitle}</p>}
              </div>
              <button onClick={() => setInspectData(null)} className="p-2 hover:bg-white/10 rounded-xl">
                <FaTimes size={14} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              <pre className="bg-[#0B2830] text-cyan-100 rounded-2xl p-4 text-xs overflow-auto font-mono leading-relaxed">
                {JSON.stringify(inspectData.payload, null, 2)}
              </pre>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => copyText(JSON.stringify(inspectData.payload, null, 2), "JSON")}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5"
              >
                <FaCopy size={11} /> Copy JSON
              </button>
              <button onClick={() => setInspectData(null)} className="px-4 py-2 bg-[#0B2830] text-white rounded-xl text-xs font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
