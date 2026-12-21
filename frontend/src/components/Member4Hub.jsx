import React, { useCallback, useEffect, useState } from 'react';
import { Leaf, Sparkles, ShieldCheck, Shirt, CalendarDays, X, Star, LogIn } from 'lucide-react';

// Member 4: Trust, Sustainability & Community (features 16-20)
const API = `${import.meta.env.VITE_API_URL || 'http://localhost:5001/api/v1'}/member4`;
const categories = ['tshirt', 'jeans', 'jacket', 'dress', 'other'];
const fabrics = ['cotton', 'denim', 'wool', 'silk', 'polyester', 'linen', 'unknown'];
const sections = [
  ['coach', 'Fashion Coach', Sparkles],
  ['impact', 'Impact Calculator', Leaf],
  ['reviews', 'Trust Center', ShieldCheck],
  ['wardrobe', 'Digital Wardrobe', Shirt],
  ['events', 'Community', CalendarDays],
];

const button = 'rounded-xl bg-[#542747] px-4 py-2 text-white font-semibold hover:bg-[#A94F2C] disabled:opacity-50';
const field = 'w-full rounded-xl border border-[#E9C7B7] bg-white px-3 py-2 text-[#38302F]';
const panel = 'rounded-2xl border border-[#E9C7B7] bg-white/85 p-5';
const card = 'rounded-xl bg-[#FFF5EB] p-3';

async function request(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Error(Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Request failed');
  }
  return data;
}

function Stars({ value }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={16} className={n <= Math.round(value) ? 'fill-[#E58B51] text-[#E58B51]' : 'text-[#E9C7B7]'} />
      ))}
    </span>
  );
}

// Shows the coach's answer with headings, bullet points and bold text instead of raw ** and ## symbols.
// Builds React elements (no raw HTML), so AI text can never inject markup into the page.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function FormattedAdvice({ text }) {
  const blocks = [];
  let list = null;
  const flush = () => {
    if (list) blocks.push(list);
    list = null;
  };
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (!line) return flush();
    if (heading) {
      flush();
      blocks.push(<h5 key={i} className="mt-3 font-bold text-[#542747]">{inline(heading[1].replace(/\*\*/g, ''))}</h5>);
    } else if (bullet || numbered) {
      const type = bullet ? 'ul' : 'ol';
      if (!list || list.type !== type) {
        flush();
        list = { type, items: [], key: i };
      }
      list.items.push(<li key={i}>{inline((bullet || numbered)[1])}</li>);
    } else {
      flush();
      blocks.push(<p key={i} className="mt-2">{inline(line)}</p>);
    }
  });
  flush();
  return (
    <div className="leading-relaxed">
      {blocks.map((b) =>
        b.type === 'ul' ? <ul key={b.key} className="mt-1 list-disc space-y-1 pl-5">{b.items}</ul>
        : b.type === 'ol' ? <ol key={b.key} className="mt-1 list-decimal space-y-1 pl-5">{b.items}</ol>
        : b,
      )}
    </div>
  );
}

function SignInNotice({ what, onRequestLogin }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB] p-3 text-sm">
      <span>Log in to {what}.</span>
      {onRequestLogin && (
        <button type="button" onClick={onRequestLogin} className={`${button} flex items-center gap-1 text-sm`}>
          <LogIn size={14} /> Log in
        </button>
      )}
    </div>
  );
}

export default function Member4Hub({
  onClose,
  authToken = '',
  userName = '',
  initialTab = 'coach',
  initialSellerId = '',
  onRequestLogin,
}) {
  const signedIn = Boolean(authToken);
  const auth = signedIn ? { Authorization: `Bearer ${authToken}` } : {};
  const [tab, setTab] = useState(initialTab);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // Feature 16: coach
  const [fabric, setFabric] = useState('cotton');
  const [coachMode, setCoachMode] = useState('repair');
  const [question, setQuestion] = useState('How can I repair a small tear?');
  const [coach, setCoach] = useState(null);
  // Feature 18: impact
  const [category, setCategory] = useState('tshirt');
  const [quantity, setQuantity] = useState(1);
  const [impact, setImpact] = useState(null);
  // Feature 17: reviews
  const [sellerId, setSellerId] = useState(initialSellerId);
  const [reviews, setReviews] = useState(null);
  const [reviewable, setReviewable] = useState([]);
  const [review, setReview] = useState({ orderId: '', rating: 5, comment: '' });
  // Feature 19: wardrobe
  const [wardrobe, setWardrobe] = useState([]);
  const [item, setItem] = useState({ title: '', category: 'tshirt', purchasePrice: 0, wears: 0 });
  // Feature 20: community
  const [events, setEvents] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [event, setEvent] = useState({ title: '', location: '', startsAt: '', capacity: 20 });

  const run = async (fn, successMessage = '') => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await fn();
      if (successMessage) setNotice(successMessage);
    } catch (e) {
      setError(e.message === 'Failed to fetch' ? 'Cannot reach the backend. Is it running?' : e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadSeller = useCallback(async (id) => setReviews(await request('/reviews/' + encodeURIComponent(id))), []);
  const loadReviewable = useCallback(
    async () => setReviewable(authToken ? await request('/my/reviewable-orders', { headers: { Authorization: `Bearer ${authToken}` } }) : []),
    [authToken],
  );
  const loadWardrobe = useCallback(
    async () => setWardrobe(await request('/wardrobe', { headers: { Authorization: `Bearer ${authToken}` } })),
    [authToken],
  );
  const loadCommunity = useCallback(async () => {
    const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
    const [e, c] = await Promise.all([request('/events', { headers }), request('/challenges', { headers })]);
    setEvents(e);
    setChallenges(c);
  }, [authToken]);

  // Load data when a tab opens.
  useEffect(() => {
    if (tab === 'reviews') {
      run(async () => {
        if (sellerId) await loadSeller(sellerId);
        await loadReviewable();
      });
    }
    if (tab === 'wardrobe' && signedIn) run(loadWardrobe);
    if (tab === 'events') run(loadCommunity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, authToken]);

  // Close with the Escape key.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const totalWears = wardrobe.reduce((sum, x) => sum + x.wears, 0);
  const totalSpent = wardrobe.reduce((sum, x) => sum + Number(x.purchase_price), 0);
  const earnedPoints = challenges.filter((c) => c.completed).reduce((sum, c) => sum + c.points, 0);

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#22121e]/80 p-3 sm:p-8" role="dialog" aria-modal="true" aria-label="Circular Living Hub">
      <div className="mx-auto max-w-5xl rounded-3xl bg-[#FFF5EB] p-5 sm:p-8 text-[#38302F] shadow-2xl">
        <header className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-[#A94F2C]">ReWear</p>
            <h2 className="text-3xl font-bold text-[#542747]">Circular Living Hub</h2>
            <p className="text-sm">
              Trust, sustainability & community{signedIn && userName ? ` • Signed in as ${userName}` : ''}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-full bg-white p-3"><X /></button>
        </header>

        <nav className="mb-6 flex flex-wrap gap-2" aria-label="Hub sections">
          {sections.map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => { setTab(key); setError(''); setNotice(''); }}
              className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold ${tab === key ? 'bg-[#542747] text-white' : 'bg-[#E9C7B7]/40 text-[#542747]'}`}
            >
              <Icon size={16} />{label}
            </button>
          ))}
        </nav>

        {error && <p role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-red-800">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-green-300 bg-green-50 p-3 text-green-800">{notice}</p>}

        {/* Feature 16: AI Circular Fashion Coach */}
        {tab === 'coach' && (
          <section className={panel}>
            <h3 className="mb-3 text-xl font-bold">AI Circular Fashion Coach</h3>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => setCoach(await request('/coach', { method: 'POST', body: JSON.stringify({ question, fabric, mode: coachMode }) })));
              }}
            >
              <label className="block">I need help with
                <select className={field} value={coachMode} onChange={(e) => setCoachMode(e.target.value)}>
                  <option value="repair">DIY garment repair</option>
                  <option value="stain">Stain removal guidance</option>
                  <option value="upcycle">Upcycling ideas</option>
                </select>
              </label>
              <label className="block">Fabric type
                <select className={field} value={fabric} onChange={(e) => setFabric(e.target.value)}>
                  {fabrics.map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>
              <label className="block">Your clothing-care question
                <textarea className={field} rows="3" value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} />
              </label>
              <button disabled={loading} className={button}>{loading ? 'Thinking…' : 'Get care guidance'}</button>
            </form>
            {coach && (
              <div className="mt-4 rounded-xl bg-[#FFF5EB] p-4">
                <FormattedAdvice text={coach.advice} />
                <p className="mt-3 text-sm font-semibold">Safety: {coach.fabricCaution}</p>
                <p className="mt-2 text-xs">{coach.note || (coach.aiPowered ? 'AI-generated guidance' : 'Offline garment-care guidance')}</p>
              </div>
            )}
          </section>
        )}

        {/* Feature 18: Sustainability Impact Calculator */}
        {tab === 'impact' && (
          <section className={panel}>
            <h3 className="mb-3 text-xl font-bold">Sustainability Impact Calculator</h3>
            <p className="mb-3 text-sm">Illustrative comparison, not independently measured impact.</p>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => setImpact(await request('/impact', { method: 'POST', body: JSON.stringify({ category, quantity: Number(quantity) }) })));
              }}
            >
              <label>Garment
                <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {categories.map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>
              <label>Items reused
                <input type="number" min="1" max="1000" className={field} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </label>
              <button className={button} disabled={loading}>Calculate</button>
            </form>
            {impact && (
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {[
                  ['Water estimate', `${impact.waterLitersEstimate.toLocaleString()} L`],
                  ['CO₂ estimate', `${impact.co2KgEstimate} kg`],
                  ['Textile waste estimate', `${impact.textileWasteKgEstimate} kg`],
                ].map(([label, value]) => (
                  <div className="rounded-xl bg-[#FFF5EB] p-4" key={label}>
                    <p className="text-sm">{label}</p>
                    <p className="text-2xl font-extrabold text-[#542747]">{value}</p>
                  </div>
                ))}
                <p className="sm:col-span-3 text-xs">{impact.methodology} {impact.sourceStatus}</p>
              </div>
            )}
          </section>
        )}

        {/* Feature 17: Verified Reviews & Trust Center */}
        {tab === 'reviews' && (
          <section className={panel}>
            <h3 className="mb-3 text-xl font-bold">Verified Reviews & Trust Center</h3>
            <p className="mb-4 text-sm">Only buyers with a completed order from a seller can review them, once per order.</p>
            <form onSubmit={(e) => { e.preventDefault(); if (sellerId) run(() => loadSeller(sellerId)); }} className="flex gap-2">
              <input className={field} placeholder="Seller ID (e.g. usr_02)" value={sellerId} onChange={(e) => setSellerId(e.target.value)} />
              <button className={button} disabled={!sellerId || loading}>View reputation</button>
            </form>

            {reviews && (
              <div className="mt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-lg font-bold">Seller {reviews.sellerId}</span>
                  {reviews.averageRating ? (
                    <>
                      <Stars value={reviews.averageRating} />
                      <span className="font-semibold">{reviews.averageRating} / 5</span>
                    </>
                  ) : <span>No ratings yet</span>}
                  <span className="text-sm">• {reviews.verifiedCount} verified review{reviews.verifiedCount === 1 ? '' : 's'}</span>
                </div>
                {reviews.reviews.map((r) => (
                  <div key={r.id} className={`mt-2 ${card}`}>
                    <Stars value={r.rating} />
                    <p className="mt-1">{r.comment}</p>
                    <p className="mt-1 text-xs text-[#38302F]/70">
                      {r.verified_purchase ? '✓ Verified purchase • ' : ''}{new Date(r.created_at).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 border-t border-[#E9C7B7] pt-4">
              <h4 className="font-bold">Write a review</h4>
              {!signedIn ? (
                <SignInNotice what="review sellers you bought from" onRequestLogin={onRequestLogin} />
              ) : reviewable.length === 0 ? (
                <p className="mt-2 text-sm">You have no completed orders waiting for a review.</p>
              ) : (
                <form
                  className="mt-2 grid gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const order = reviewable.find((o) => o.order_id === review.orderId);
                    if (!order) return setError('Choose one of your completed orders');
                    run(async () => {
                      await request('/reviews', { method: 'POST', headers: auth, body: JSON.stringify({ ...review, sellerId: order.seller_id }) });
                      setSellerId(order.seller_id);
                      setReview({ orderId: '', rating: 5, comment: '' });
                      await loadSeller(order.seller_id);
                      await loadReviewable();
                    }, 'Thank you! Your verified review was posted.');
                  }}
                >
                  <select className={field} value={review.orderId} onChange={(e) => setReview({ ...review, orderId: e.target.value })}>
                    <option value="">Choose a completed order…</option>
                    {reviewable.map((o) => <option key={o.order_id} value={o.order_id}>{o.order_id} — seller {o.seller_id}</option>)}
                  </select>
                  <select className={field} value={review.rating} onChange={(e) => setReview({ ...review, rating: Number(e.target.value) })}>
                    {[5, 4, 3, 2, 1].map((x) => <option value={x} key={x}>{x} star{x > 1 ? 's' : ''}</option>)}
                  </select>
                  <textarea className={field} minLength={5} maxLength={1000} placeholder="How was the item and the seller?" value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} />
                  <button disabled={loading || !review.orderId} className={button}>Submit verified review</button>
                </form>
              )}
            </div>
          </section>
        )}

        {/* Feature 19: Digital Wardrobe & Cost-per-Wear */}
        {tab === 'wardrobe' && (
          <section className={panel}>
            <h3 className="mb-3 text-xl font-bold">Digital Wardrobe & Cost per Wear</h3>
            <p className="mb-3 text-sm">Cost per wear = purchase price ÷ number of wears. The more you wear something, the better value it becomes.</p>
            {!signedIn ? (
              <SignInNotice what="keep your digital wardrobe" onRequestLogin={onRequestLogin} />
            ) : (
              <>
                {wardrobe.length > 0 && (
                  <div className="mb-4 grid gap-3 sm:grid-cols-3">
                    {[
                      ['Garments', wardrobe.length],
                      ['Total wears', totalWears],
                      ['Average cost per wear', totalWears ? `৳${(totalSpent / totalWears).toFixed(2)}` : '—'],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-[#FFF5EB] p-4">
                        <p className="text-sm">{label}</p>
                        <p className="text-2xl font-extrabold text-[#542747]">{value}</p>
                      </div>
                    ))}
                  </div>
                )}
                <form
                  className="grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      await request('/wardrobe', { method: 'POST', headers: auth, body: JSON.stringify({ ...item, purchasePrice: Number(item.purchasePrice), wears: Number(item.wears) }) });
                      setItem({ title: '', category: 'tshirt', purchasePrice: 0, wears: 0 });
                      await loadWardrobe();
                    }, 'Garment added to your wardrobe.');
                  }}
                >
                  <h4 className="sm:col-span-2 font-bold">Add a garment</h4>
                  <input className={field} placeholder="Garment title" value={item.title} maxLength={120} onChange={(e) => setItem({ ...item, title: e.target.value })} />
                  <select className={field} value={item.category} onChange={(e) => setItem({ ...item, category: e.target.value })}>
                    {categories.map((x) => <option key={x}>{x}</option>)}
                  </select>
                  <label>Price (৳)<input className={field} type="number" min="0" value={item.purchasePrice} onChange={(e) => setItem({ ...item, purchasePrice: e.target.value })} /></label>
                  <label>Times already worn<input className={field} type="number" min="0" value={item.wears} onChange={(e) => setItem({ ...item, wears: e.target.value })} /></label>
                  <button disabled={loading || !item.title.trim()} className={button}>Add garment</button>
                </form>
                <div className="mt-4 space-y-2">
                  {wardrobe.length === 0 && <p className="text-sm">Your wardrobe is empty. Add your first garment above.</p>}
                  {wardrobe.map((x) => (
                    <div key={x.id} className={`flex flex-wrap items-center justify-between gap-3 ${card}`}>
                      <div>
                        <b>{x.title}</b> <span className="text-xs">({x.category})</span>
                        <p className="text-sm">৳{Number(x.purchase_price)} • {x.wears} wears • {x.costPerWear != null ? `৳${x.costPerWear} per wear` : 'not worn yet'}</p>
                      </div>
                      <button
                        className={button}
                        disabled={loading}
                        onClick={() => run(async () => { await request('/wardrobe/' + x.id + '/wear', { method: 'POST', headers: auth }); await loadWardrobe(); })}
                      >
                        + Record wear
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* Feature 20: Community Swap Events & Circularity Challenges */}
        {tab === 'events' && (
          <section className={panel}>
            <h3 className="mb-3 text-xl font-bold">Community Swap Events & Challenges</h3>
            {!signedIn && <SignInNotice what="join events, host events and complete challenges" onRequestLogin={onRequestLogin} />}
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <div>
                <h4 className="mb-2 font-bold">Upcoming swap events</h4>
                {events.length === 0 && <p className="text-sm">No upcoming events posted yet.</p>}
                {events.map((x) => {
                  const full = x.attendees >= x.capacity;
                  return (
                    <div className={`mb-2 ${card}`} key={x.id}>
                      <b>{x.title}</b>
                      <p>{x.location} • {new Date(x.starts_at).toLocaleString()}</p>
                      <p className="text-sm">{x.attendees}/{x.capacity} spots taken</p>
                      <button
                        disabled={!signedIn || loading || x.joined || full}
                        className={`${button} mt-2`}
                        onClick={() => run(async () => { await request('/events/' + x.id + '/join', { method: 'POST', headers: auth }); await loadCommunity(); }, `You're registered for ${x.title}.`)}
                      >
                        {x.joined ? 'Joined ✓' : full ? 'Event full' : 'Join event'}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div>
                <h4 className="mb-2 font-bold">
                  Circularity challenges{signedIn ? ` • ${earnedPoints} points earned` : ''}
                </h4>
                {challenges.map((x) => (
                  <div className={`mb-2 ${card}`} key={x.id}>
                    <b>{x.title} • {x.points} points</b>
                    <p className="text-sm">{x.description}</p>
                    <button
                      disabled={!signedIn || loading || x.completed}
                      className={`${button} mt-2`}
                      onClick={() => run(async () => { await request('/challenges/' + x.id + '/complete', { method: 'POST', headers: auth }); await loadCommunity(); }, `Challenge completed: +${x.points} points`)}
                    >
                      {x.completed ? 'Completed ✓' : 'Mark completed (self-reported)'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {signedIn && (
              <form
                className="mt-4 grid gap-2 border-t border-[#E9C7B7] pt-4 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!event.startsAt) return setError('Choose a start date and time');
                  run(async () => {
                    await request('/events', { method: 'POST', headers: auth, body: JSON.stringify({ ...event, capacity: Number(event.capacity), startsAt: new Date(event.startsAt).toISOString() }) });
                    setEvent({ title: '', location: '', startsAt: '', capacity: 20 });
                    await loadCommunity();
                  }, 'Your swap event is posted.');
                }}
              >
                <h4 className="sm:col-span-2 font-bold">Host a campus swap event</h4>
                <input className={field} placeholder="Event title" maxLength={140} value={event.title} onChange={(e) => setEvent({ ...event, title: e.target.value })} />
                <input className={field} placeholder="Location" maxLength={180} value={event.location} onChange={(e) => setEvent({ ...event, location: e.target.value })} />
                <label>Start date and time<input className={field} type="datetime-local" value={event.startsAt} onChange={(e) => setEvent({ ...event, startsAt: e.target.value })} /></label>
                <label>Capacity<input className={field} type="number" min="2" max="1000" value={event.capacity} onChange={(e) => setEvent({ ...event, capacity: e.target.value })} /></label>
                <button disabled={loading || !event.title.trim() || !event.location.trim()} className={button}>Create event</button>
              </form>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
