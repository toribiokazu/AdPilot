import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdPreview from "@/components/AdPreview";
import { copywriter, type CopyBrief } from "@/ai/copywriter";
import { addCampaign, uid } from "@/lib/store";
import { OBJECTIVES, type AdCreative, type Campaign, type Objective, type PlatformId } from "@/lib/types";
import { validateForPlatforms, type ValidationIssue } from "@/platforms/adapter";
import { PLATFORM_ORDER, PLATFORM_SPECS } from "@/platforms/specs";

const STEPS = ["Basics", "Platforms", "Audience & budget", "Creative"] as const;

const EMPTY_CREATIVE: AdCreative = {
  headline: "",
  primaryText: "",
  description: "",
  cta: "Learn More",
  landingUrl: "https://",
};

const inputCls =
  "w-full rounded-lg border border-edge bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none";
const labelCls = "mb-1 block text-sm font-medium text-ink-2";

export default function CampaignNew() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  const [name, setName] = useState("");
  const [objective, setObjective] = useState<Objective>("conversions");
  const [platforms, setPlatforms] = useState<PlatformId[]>(["meta", "google"]);
  const [locations, setLocations] = useState("United States");
  const [ageMin, setAgeMin] = useState(18);
  const [ageMax, setAgeMax] = useState(65);
  const [interests, setInterests] = useState("");
  const [dailyAmount, setDailyAmount] = useState(100);
  const [creative, setCreative] = useState<AdCreative>(EMPTY_CREATIVE);

  const [product, setProduct] = useState("");
  const [tone, setTone] = useState<CopyBrief["tone"]>("professional");
  const [drafts, setDrafts] = useState<AdCreative[]>([]);
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const issues: ValidationIssue[] = useMemo(() => {
    if (step !== 3) return [];
    const all = validateForPlatforms(platforms, creative);
    // Identical messages (e.g. the landing-URL check) repeat per platform — show each once.
    const seen = new Set<string>();
    return all.filter((i) => !seen.has(i.message) && seen.add(i.message));
  }, [step, platforms, creative]);
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  const stepValid =
    step === 0 ? name.trim().length > 0 :
    step === 1 ? platforms.length > 0 :
    step === 2 ? dailyAmount > 0 && ageMin <= ageMax :
    errors.length === 0;

  function togglePlatform(p: PlatformId) {
    setPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  }

  async function generateCopy() {
    setGenerating(true);
    setAiError(null);
    try {
      const out = await copywriter.generate(
        { product, audience: interests || "busy professionals", tone, objective, platform: platforms[0], landingUrl: creative.landingUrl },
        3,
      );
      setDrafts(out);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "Copy generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  function launch() {
    const campaign: Campaign = {
      id: uid(),
      name: name.trim(),
      objective,
      platforms: PLATFORM_ORDER.filter((p) => platforms.includes(p)),
      audience: { locations, ageMin, ageMax, interests },
      budget: { dailyAmount, currency: "USD" },
      status: "active",
      createdAt: new Date().toISOString().slice(0, 10),
      variants: [{ id: uid(), name: "Variant A", creative, status: "active" }],
    };
    addCampaign(campaign);
    navigate(`/campaigns/${campaign.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">New campaign</h1>

      <ol className="flex flex-wrap gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`rounded-full px-3 py-1 ${
              i === step ? "bg-accent/10 font-medium text-accent" : i < step ? "text-ink-2" : "text-ink-3"
            }`}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      <div className="rounded-xl border border-edge bg-surface p-6">
        {step === 0 && (
          <div className="flex max-w-lg flex-col gap-4">
            <div>
              <label className={labelCls} htmlFor="c-name">Campaign name</label>
              <input id="c-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Spring launch" />
            </div>
            <div>
              <span className={labelCls}>Objective</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {OBJECTIVES.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setObjective(o.id)}
                    className={`rounded-lg border p-3 text-left ${
                      objective === o.id ? "border-accent bg-accent/5" : "border-edge hover:bg-ink/[0.025]"
                    }`}
                  >
                    <div className="text-sm font-medium text-ink">{o.label}</div>
                    <div className="text-xs text-ink-3">{o.hint}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <span className={labelCls}>Where should this campaign run?</span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {PLATFORM_ORDER.map((p) => {
                const spec = PLATFORM_SPECS[p];
                const on = platforms.includes(p);
                return (
                  <button
                    key={p}
                    onClick={() => togglePlatform(p)}
                    className={`rounded-lg border p-3 text-left ${on ? "border-accent bg-accent/5" : "border-edge hover:bg-ink/[0.025]"}`}
                  >
                    <div className="flex items-center gap-2 text-sm font-medium text-ink">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--series-${{ meta: 1, google: 2, linkedin: 3, tiktok: 4, x: 5 }[p]})` }} />
                      {spec.label}
                      {on && <span className="ml-auto text-accent">✓</span>}
                    </div>
                    <div className="mt-1 text-xs text-ink-3">{spec.notes}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex max-w-lg flex-col gap-4">
            <div>
              <label className={labelCls} htmlFor="c-loc">Locations</label>
              <input id="c-loc" className={inputCls} value={locations} onChange={(e) => setLocations(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="c-agemin">Age min</label>
                <input id="c-agemin" type="number" min={13} max={100} className={inputCls} value={ageMin} onChange={(e) => setAgeMin(+e.target.value)} />
              </div>
              <div>
                <label className={labelCls} htmlFor="c-agemax">Age max</label>
                <input id="c-agemax" type="number" min={13} max={100} className={inputCls} value={ageMax} onChange={(e) => setAgeMax(+e.target.value)} />
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="c-int">Interests / segments</label>
              <input id="c-int" className={inputCls} value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="digital marketing, SaaS founders" />
            </div>
            <div>
              <label className={labelCls} htmlFor="c-budget">Daily budget (USD, across all platforms)</label>
              <input id="c-budget" type="number" min={1} className={inputCls} value={dailyAmount} onChange={(e) => setDailyAmount(+e.target.value)} />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-6">
            <div className="rounded-lg border border-edge p-4">
              <div className="mb-3 text-sm font-medium text-ink">AI copywriter</div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-52 flex-1">
                  <label className={labelCls} htmlFor="ai-product">What are you advertising?</label>
                  <input id="ai-product" className={inputCls} value={product} onChange={(e) => setProduct(e.target.value)} placeholder="AdPilot, a cross-platform ad manager" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="ai-tone">Tone</label>
                  <select id="ai-tone" className={inputCls} value={tone} onChange={(e) => setTone(e.target.value as CopyBrief["tone"]) }>
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="bold">Bold</option>
                  </select>
                </div>
                <button
                  onClick={generateCopy}
                  disabled={generating}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  {generating ? "Generating…" : "Generate 3 drafts"}
                </button>
              </div>
              {aiError && <div className="mt-2 text-xs text-critical">▲ {aiError}</div>}
              {drafts.length > 0 && (
                <div className="mt-4 grid gap-2 lg:grid-cols-3">
                  {drafts.map((d, i) => (
                    <button
                      key={i}
                      onClick={() => setCreative((c) => ({ ...d, landingUrl: c.landingUrl }))}
                      className="rounded-lg border border-edge p-3 text-left hover:border-accent"
                    >
                      <div className="text-sm font-medium text-ink">{d.headline}</div>
                      <div className="mt-1 line-clamp-3 text-xs text-ink-2">{d.primaryText}</div>
                      <div className="mt-2 text-xs text-accent">Use this draft</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="flex flex-col gap-4">
                {(
                  [
                    ["headline", "Headline"],
                    ["primaryText", "Primary text"],
                    ["description", "Description"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className={labelCls} htmlFor={`cr-${field}`}>
                      {label} <span className="text-ink-3">({creative[field].length} chars)</span>
                    </label>
                    {field === "primaryText" ? (
                      <textarea
                        id={`cr-${field}`}
                        rows={3}
                        className={inputCls}
                        value={creative[field]}
                        onChange={(e) => setCreative({ ...creative, [field]: e.target.value })}
                      />
                    ) : (
                      <input
                        id={`cr-${field}`}
                        className={inputCls}
                        value={creative[field]}
                        onChange={(e) => setCreative({ ...creative, [field]: e.target.value })}
                      />
                    )}
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls} htmlFor="cr-cta">Call to action</label>
                    <input id="cr-cta" className={inputCls} value={creative.cta} onChange={(e) => setCreative({ ...creative, cta: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="cr-url">Landing URL</label>
                    <input id="cr-url" className={inputCls} value={creative.landingUrl} onChange={(e) => setCreative({ ...creative, landingUrl: e.target.value })} />
                  </div>
                </div>

                {issues.length > 0 && (
                  <ul className="flex flex-col gap-1.5 rounded-lg border border-edge p-3 text-xs">
                    {errors.map((i, idx) => (
                      <li key={`e${idx}`} className="text-critical">▲ {i.message}</li>
                    ))}
                    {warnings.map((i, idx) => (
                      <li key={`w${idx}`} className="text-ink-2">● {i.message}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap gap-4 lg:justify-end">
                {platforms.slice(0, 2).map((p) => (
                  <AdPreview key={p} platform={p} creative={creative} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="rounded-lg border border-edge px-4 py-2 text-sm text-ink-2 disabled:opacity-40"
        >
          Back
        </button>
        {step < STEPS.length - 1 ? (
          <button
            onClick={() => setStep((s) => s + 1)}
            disabled={!stepValid}
            className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Continue
          </button>
        ) : (
          <button
            onClick={launch}
            disabled={!stepValid}
            className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Launch campaign
          </button>
        )}
      </div>
    </div>
  );
}
