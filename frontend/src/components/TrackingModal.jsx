import React, { useEffect, useState } from 'react';
import {
  X,
  Truck,
  Search,
  CheckCircle2,
  AlertCircle,
  Bell,
  Package,
  MapPin,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  confirmShipmentDelivery,
  createShipment,
  getShipmentNotifications,
  getShipments,
  initiateRentalReturnShipment,
  lookupShipment,
  markShipmentNotificationRead,
  stepShipmentStatus,
} from '../services/transactionService';

const FORWARD_STEPS = ['PICKUP_REQUESTED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const RETURN_STEPS = ['RETURN_REQUESTED', 'RETURN_IN_TRANSIT', 'RETURN_RECEIVED'];

export default function TrackingModal({ isOpen, onClose, initialDraft, currentUser }) {
  const [activeTab, setActiveTab] = useState('track'); // 'track' | 'create' | 'notifications'
  const [searchTerm, setSearchTerm] = useState('');
  const [statusBanner, setStatusBanner] = useState(null);

  const [shipments, setShipments] = useState([
    {
      id: 'shp_seed_01',
      trackingNumber: 'RWR-TRK-2026-8841',
      referenceType: 'ORDER',
      referenceId: 'ORD-2026-9481',
      itemTitle: 'Vintage Corduroy Oversized Jacket',
      type: 'CAMPUS_PICKUP',
      courierProvider: 'ReWear Campus Courier (Simulated)',
      isSimulated: true,
      senderName: 'Zerin Tasnim',
      senderLocation: 'Dhaka University, TSC Hub',
      recipientName: 'Mehedi Hasan',
      recipientLocation: 'BRAC University, Building 2, Level 5',
      deliveryConfirmedByRecipient: false,
      status: 'OUT_FOR_DELIVERY',
      timeline: [
        { status: 'PICKUP_REQUESTED', location: 'Dhaka University, TSC Hub', note: 'Pickup scheduled by seller.', timestamp: new Date(Date.now() - 36000000).toISOString() },
        { status: 'PICKED_UP', location: 'Dhaka University Hub', note: 'Sealed in reusable cloth mailer.', timestamp: new Date(Date.now() - 25200000).toISOString() },
        { status: 'IN_TRANSIT', location: 'Mohakhali Sorting Point', note: 'En route via electric shuttle.', timestamp: new Date(Date.now() - 10800000).toISOString() },
        { status: 'OUT_FOR_DELIVERY', location: 'Merul Badda Campus Gate', note: 'Rider approaching Building 2 desk.', timestamp: new Date(Date.now() - 2400000).toISOString() },
      ],
    },
    {
      id: 'shp_seed_02',
      trackingNumber: 'RWR-TRK-2026-5219',
      referenceType: 'RENTAL',
      referenceId: 'RNT-2026-3988',
      itemTitle: 'Minimalist Oversized Wool Blazer',
      type: 'RENTAL_RETURN',
      courierProvider: 'Pathao / ReWear Demo Courier (Simulated)',
      isSimulated: true,
      senderName: 'Sadia Rahman',
      senderLocation: 'Dhaka University, Rokeya Hall',
      recipientName: 'Tanjim Ahmed',
      recipientLocation: 'NSU Main Campus Hub',
      returnTrackingNumber: 'RWR-RET-2026-5219',
      deliveryConfirmedByRecipient: false,
      status: 'RETURN_REQUESTED',
      timeline: [
        { status: 'RETURN_REQUESTED', location: 'Dhaka University, Rokeya Hall', note: 'Rental return pickup requested.', timestamp: new Date(Date.now() - 18000000).toISOString() },
      ],
    },
  ]);

  const [notifications, setNotifications] = useState([
    {
      id: 'ntf_seed_01',
      trackingNumber: 'RWR-TRK-2026-8841',
      message: 'Your parcel RWR-TRK-2026-8841 is out for delivery near Merul Badda Campus Gate.',
      type: 'DELIVERY',
      sentAt: new Date(Date.now() - 2400000).toISOString(),
      read: false,
    },
    {
      id: 'ntf_seed_02',
      trackingNumber: 'RWR-TRK-2026-5219',
      message: 'Rental return pickup scheduled for Minimalist Oversized Wool Blazer.',
      type: 'RETURN',
      sentAt: new Date(Date.now() - 18000000).toISOString(),
      read: false,
    },
  ]);

  // Create Pickup form
  const [refType, setRefType] = useState('ORDER');
  const [refId, setRefId] = useState('ORD-2026-9481');
  const [itemTitle, setItemTitle] = useState('');
  const [shipmentType, setShipmentType] = useState('ORDER_DELIVERY');
  const [senderName, setSenderName] = useState('Zerin Tasnim');
  const [senderLocation, setSenderLocation] = useState('Dhaka University, TSC Hub');
  const [recipientName, setRecipientName] = useState(currentUser?.name || 'Mehedi Hasan');
  const [recipientLocation, setRecipientLocation] = useState('BRAC University, Building 2');

  useEffect(() => {
    if (!isOpen) return;
    setStatusBanner(null);

    if (initialDraft) {
      setRefType(initialDraft.referenceType || 'ORDER');
      setRefId(initialDraft.referenceId || '');
      setItemTitle(initialDraft.itemTitle || '');
      setShipmentType(
        initialDraft.type ||
          (initialDraft.referenceType === 'SWAP'
            ? 'SWAP_DISPATCH'
            : initialDraft.referenceType === 'RENTAL'
            ? 'RENTAL_DELIVERY'
            : 'ORDER_DELIVERY'),
      );
      if (initialDraft.senderName) setSenderName(initialDraft.senderName);
      if (initialDraft.senderLocation) setSenderLocation(initialDraft.senderLocation);
      if (initialDraft.recipientName) setRecipientName(initialDraft.recipientName);
      if (initialDraft.recipientLocation) setRecipientLocation(initialDraft.recipientLocation);
      setActiveTab('create');
    } else {
      setActiveTab('track');
    }

    getShipments().then((data) => {
      if (Array.isArray(data) && data.length > 0) setShipments(data);
    });
    getShipmentNotifications().then((data) => {
      if (Array.isArray(data) && data.length > 0) setNotifications(data);
    });
  }, [isOpen, initialDraft]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredShipments = shipments.filter((s) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      s.trackingNumber.toLowerCase().includes(q) ||
      s.referenceId.toLowerCase().includes(q) ||
      s.itemTitle.toLowerCase().includes(q)
    );
  });

  const handleLookup = async () => {
    if (!searchTerm.trim()) return;
    setStatusBanner(null);
    try {
      const found = await lookupShipment(searchTerm.trim());
      if (found) {
        setShipments((prev) => (prev.some((s) => s.id === found.id) ? prev : [found, ...prev]));
        setStatusBanner({ type: 'success', text: `Located tracking record ${found.trackingNumber}.` });
      }
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleCreateShipment = async (e) => {
    e.preventDefault();
    setStatusBanner(null);
    const payload = {
      referenceType: refType,
      referenceId: refId || `REF-${Date.now().toString().slice(-4)}`,
      itemTitle: itemTitle || 'ReWear Circular Garment',
      type: shipmentType,
      courierProvider: 'ReWear Campus Courier (Simulated)',
      senderName,
      senderLocation,
      recipientName,
      recipientLocation,
    };

    try {
      const serverCreated = await createShipment(payload);
      const isReturn = payload.type === 'RENTAL_RETURN';
      const created = serverCreated || {
        id: `shp_${Date.now()}`,
        trackingNumber: `${isReturn ? 'RWR-RET' : 'RWR-TRK'}-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        ...payload,
        isSimulated: true,
        deliveryConfirmedByRecipient: false,
        status: isReturn ? 'RETURN_REQUESTED' : 'PICKUP_REQUESTED',
        timeline: [
          {
            status: isReturn ? 'RETURN_REQUESTED' : 'PICKUP_REQUESTED',
            location: payload.senderLocation,
            note: 'Pickup request submitted (simulated courier workflow).',
            timestamp: new Date().toISOString(),
          },
        ],
      };

      setShipments((prev) => [created, ...prev]);
      setNotifications((prev) => [
        {
          id: `ntf_${Date.now()}`,
          trackingNumber: created.trackingNumber,
          message: `Pickup scheduled for "${created.itemTitle}" (${created.trackingNumber}).`,
          type: isReturn ? 'RETURN' : 'PICKUP',
          sentAt: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ]);
      setActiveTab('track');
      setStatusBanner({ type: 'success', text: `Tracking ID ${created.trackingNumber} generated!` });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleStep = async (shipment) => {
    setStatusBanner(null);
    const seq = shipment.type === 'RENTAL_RETURN' ? RETURN_STEPS : FORWARD_STEPS;
    const idx = seq.indexOf(shipment.status);
    if (idx === -1 || idx >= seq.length - 1) return;

    try {
      const updated = await stepShipmentStatus(shipment.id);
      const nextStatus = seq[idx + 1];
      const nextObj = updated || {
        ...shipment,
        status: nextStatus,
        timeline: [
          ...shipment.timeline,
          {
            status: nextStatus,
            location: nextStatus === 'DELIVERED' || nextStatus === 'RETURN_RECEIVED' ? shipment.recipientLocation : 'Dhaka Campus Hub',
            note: `[Simulated Courier] Milestone advanced to ${nextStatus.replace(/_/g, ' ')}.`,
            timestamp: new Date().toISOString(),
          },
        ],
      };
      setShipments((prev) => prev.map((s) => (s.id === shipment.id ? nextObj : s)));
      setNotifications((prev) => [
        {
          id: `ntf_${Date.now()}`,
          trackingNumber: shipment.trackingNumber,
          message: `${shipment.trackingNumber} moved to ${nextObj.status.replace(/_/g, ' ')}.`,
          type: nextObj.status.startsWith('RETURN') ? 'RETURN' : 'TRANSIT',
          sentAt: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ]);
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleConfirmDelivery = async (shipment) => {
    setStatusBanner(null);
    try {
      const updated = await confirmShipmentDelivery(shipment.id);
      const finalStatus = shipment.type === 'RENTAL_RETURN' ? 'RETURN_RECEIVED' : 'DELIVERED';
      const nextObj = updated || {
        ...shipment,
        status: finalStatus,
        deliveryConfirmedByRecipient: true,
        timeline: [
          ...shipment.timeline,
          {
            status: finalStatus,
            location: shipment.recipientLocation,
            note: 'Recipient confirmed receipt of garment.',
            timestamp: new Date().toISOString(),
          },
        ],
      };
      setShipments((prev) => prev.map((s) => (s.id === shipment.id ? nextObj : s)));
      setStatusBanner({ type: 'success', text: `Delivery confirmed for ${shipment.trackingNumber}.` });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleInitiateReturn = async (shipment) => {
    setStatusBanner(null);
    try {
      const ret = await initiateRentalReturnShipment(shipment.id);
      const created = ret || {
        id: `shp_${Date.now()}`,
        trackingNumber: `RWR-RET-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        referenceType: 'RENTAL',
        referenceId: shipment.referenceId,
        itemTitle: shipment.itemTitle,
        type: 'RENTAL_RETURN',
        courierProvider: shipment.courierProvider,
        isSimulated: true,
        senderName: shipment.recipientName,
        senderLocation: shipment.recipientLocation,
        recipientName: shipment.senderName,
        recipientLocation: shipment.senderLocation,
        deliveryConfirmedByRecipient: false,
        status: 'RETURN_REQUESTED',
        timeline: [
          {
            status: 'RETURN_REQUESTED',
            location: shipment.recipientLocation,
            note: 'Return tracking leg initiated.',
            timestamp: new Date().toISOString(),
          },
        ],
      };
      setShipments((prev) => [created, ...prev]);
      setStatusBanner({ type: 'success', text: `Return tracking ${created.trackingNumber} created.` });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleMarkRead = async (id) => {
    await markShipmentNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn overflow-y-auto">
      <div className="bg-[#FFF5EB] w-full max-w-4xl rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-[#E9C7B7] relative my-8 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-[#E9C7B7]/60 text-[#542747] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-[#E9C7B7]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#542747] flex items-center justify-center text-[#FFF5EB] shadow-sm">
              <Truck className="w-5 h-5 text-[#E58B51]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">Campus Courier & Returns</span>
                <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                  Simulated Workflow
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#542747]">Delivery, Pickup & Return Tracking</h2>
            </div>
          </div>

          <div className="flex rounded-xl bg-[#E9C7B7]/50 p-1 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab('track')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                activeTab === 'track' ? 'bg-[#542747] text-white' : 'text-[#38302F]'
              }`}
            >
              Track
            </button>
            <button
              onClick={() => setActiveTab('create')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                activeTab === 'create' ? 'bg-[#542747] text-white' : 'text-[#38302F]'
              }`}
            >
              Request Pickup
            </button>
            <button
              onClick={() => setActiveTab('notifications')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                activeTab === 'notifications' ? 'bg-[#542747] text-white' : 'text-[#38302F]'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{unreadCount}</span>
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusBanner && (
          <div
            className={`mb-4 p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              statusBanner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {statusBanner.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              {statusBanner.text}
            </span>
            <button type="button" onClick={() => setStatusBanner(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: TRACK SHIPMENTS */}
        {activeTab === 'track' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#A94F2C] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Enter tracking number (e.g. RWR-TRK-2026-8841) or order ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9C7B7] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                />
              </div>
              <button
                type="button"
                onClick={handleLookup}
                className="px-4 py-2 rounded-xl bg-[#542747] text-white text-xs font-bold hover:bg-[#A94F2C]"
              >
                Lookup
              </button>
            </div>

            {filteredShipments.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-[#E9C7B7] text-center text-xs text-[#38302F]/70">
                No matching shipments found.
              </div>
            ) : (
              filteredShipments.map((s) => {
                const steps = s.type === 'RENTAL_RETURN' ? RETURN_STEPS : FORWARD_STEPS;
                const currentIdx = Math.max(0, steps.indexOf(s.status));
                const isFinal = currentIdx >= steps.length - 1;

                return (
                  <div key={s.id} className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9C7B7]">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#542747]">{s.trackingNumber}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#E9C7B7]/60 text-[#542747] text-[10px] font-bold">
                            {s.type.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#38302F]/70 mt-0.5">
                          Ref: <strong>{s.referenceId}</strong> • {s.courierProvider}
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                          isFinal ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-[#542747]">{s.itemTitle}</div>
                        <div className="text-[11px] text-[#38302F]/70 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-[#A94F2C]" />
                          <span>{s.senderLocation}</span>
                          <ArrowRight className="w-3 h-3 text-[#A94F2C]" />
                          <span>{s.recipientLocation}</span>
                        </div>
                      </div>
                      {s.deliveryConfirmedByRecipient && (
                        <span className="text-emerald-700 font-bold flex items-center gap-1 text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed by Recipient
                        </span>
                      )}
                    </div>

                    {/* Visual Progress Bar */}
                    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
                      {steps.map((st, idx) => (
                        <div key={st} className="space-y-1">
                          <div
                            className={`h-2 rounded-full ${
                              idx <= currentIdx ? 'bg-[#A94F2C]' : 'bg-[#E9C7B7]/60'
                            }`}
                          />
                          <div className={`text-[9px] font-bold leading-tight ${idx <= currentIdx ? 'text-[#542747]' : 'text-[#38302F]/40'}`}>
                            {st.replace(/_/g, ' ')}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Timeline Events */}
                    <div className="bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7] space-y-2 max-h-36 overflow-y-auto">
                      {s.timeline.map((ev, i) => (
                        <div key={i} className="flex items-start gap-2 text-[11px]">
                          <div className="w-2 h-2 rounded-full bg-[#A94F2C] mt-1 shrink-0" />
                          <div className="flex-1">
                            <span className="font-bold text-[#542747]">{ev.status.replace(/_/g, ' ')}</span>
                            <span className="text-[#38302F]/60"> • {ev.location}</span>
                            <div className="text-[#38302F]/70">{ev.note}</div>
                          </div>
                          <span className="text-[10px] text-[#38302F]/50 shrink-0">
                            {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#E9C7B7]/60">
                      {s.referenceType === 'RENTAL' && s.type !== 'RENTAL_RETURN' && !s.returnTrackingNumber && (
                        <button
                          type="button"
                          onClick={() => handleInitiateReturn(s)}
                          className="px-3 py-1.5 rounded-lg border border-[#E9C7B7] bg-white text-[#542747] font-bold flex items-center gap-1 hover:bg-[#FFF5EB]"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[#A94F2C]" />
                          <span>Initiate Return Tracking</span>
                        </button>
                      )}
                      {!isFinal && (
                        <button
                          type="button"
                          onClick={() => handleStep(s)}
                          className="px-3 py-1.5 rounded-lg bg-[#A94F2C] hover:bg-[#8c3e20] text-white font-bold"
                        >
                          Advance Milestone (Demo)
                        </button>
                      )}
                      {!s.deliveryConfirmedByRecipient && (
                        <button
                          type="button"
                          onClick={() => handleConfirmDelivery(s)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm Receipt</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: REQUEST PICKUP */}
        {activeTab === 'create' && (
          <form onSubmit={handleCreateShipment} className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 text-xs">
            <div className="flex items-center gap-2 text-[#542747] font-bold text-sm">
              <Package className="w-4 h-4 text-[#A94F2C]" />
              <span>Schedule Courier Pickup (Simulated Campus Logistics)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Reference Type</label>
                <select
                  value={refType}
                  onChange={(e) => setRefType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                >
                  <option value="ORDER">Order</option>
                  <option value="SWAP">Swap</option>
                  <option value="RENTAL">Rental</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Reference ID</label>
                <input
                  type="text"
                  required
                  value={refId}
                  onChange={(e) => setRefId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#542747] mb-1">Shipment Type</label>
                <select
                  value={shipmentType}
                  onChange={(e) => setShipmentType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                >
                  <option value="ORDER_DELIVERY">Order Delivery</option>
                  <option value="CAMPUS_PICKUP">Campus Hub Pickup</option>
                  <option value="SWAP_DISPATCH">Swap Exchange Dispatch</option>
                  <option value="RENTAL_DELIVERY">Rental Delivery</option>
                  <option value="RENTAL_RETURN">Rental Return</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#542747] mb-1">Garment Title</label>
              <input
                type="text"
                required
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="e.g. Vintage Corduroy Oversized Jacket"
                className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="block font-semibold text-[#542747]">Sender Name & Pickup Hub</label>
                <input
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
                <input
                  type="text"
                  required
                  value={senderLocation}
                  onChange={(e) => setSenderLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
              <div className="space-y-2">
                <label className="block font-semibold text-[#542747]">Recipient Name & Drop-off</label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
                <input
                  type="text"
                  required
                  value={recipientLocation}
                  onChange={(e) => setRecipientLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#A94F2C] hover:bg-[#8c3e20] text-white font-bold flex items-center gap-1.5"
              >
                <Truck className="w-4 h-4" />
                <span>Generate Tracking & Request Pickup</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: NOTIFICATIONS */}
        {activeTab === 'notifications' && (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
                  n.read ? 'bg-white border-[#E9C7B7]/60 opacity-75' : 'bg-white border-2 border-[#E58B51]'
                }`}
              >
                <div>
                  <div className="font-mono text-[10px] font-bold text-[#A94F2C]">{n.trackingNumber}</div>
                  <div className="font-semibold text-[#542747] mt-0.5">{n.message}</div>
                  <div className="text-[10px] text-[#38302F]/50 mt-0.5">{new Date(n.sentAt).toLocaleString()}</div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="px-3 py-1 rounded-lg bg-[#FFF5EB] border border-[#E9C7B7] text-[#542747] font-bold shrink-0 hover:bg-[#E9C7B7]/40"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
