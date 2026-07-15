const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src', 'pages', 'officesync', 'OfficeSync.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Replace states
const oldStates = `  // Calendar states
  const [viewMode, setViewMode] = useState("day"); // day, week, month
  const [currentDate, setCurrentDate] = useState(new Date());
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);`;

const newStates = `  // Calendar states
  const [selectedDate, setSelectedDate] = useState(getLocalDateString(new Date()));
  const [dateTabs, setDateTabs] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  useEffect(() => {
    const tabs = [];
    const daysName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthsName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      tabs.push({
        dateString: getLocalDateString(d),
        dayName: daysName[d.getDay()],
        dayNum: d.getDate(),
        monthName: monthsName[d.getMonth()]
      });
    }
    setDateTabs(tabs);
  }, []);`;

content = content.replace(oldStates, newStates);

// 2. Replace activeBookings
const oldActiveBookings = `  // Filter bookings for current views
  const activeBookings = useMemo(() => {
    const list = bookings.filter(b => b.status !== "Rejected" && b.status !== "Cancelled");
    const viewDates = new Set();
    viewDates.add(getLocalDateString(currentDate));
    try {
      getWeekDays(currentDate).forEach(d => viewDates.add(getLocalDateString(d)));
    } catch(e) {}
    try {
      getMonthDays(currentDate).forEach(d => viewDates.add(getLocalDateString(d)));
    } catch(e) {}
    viewDates.forEach(dateStr => {
      list.push({
        _id: \`lunch-\${dateStr}\`,
        title: "Lunch Break",
        bookedBy: "SYSTEM",
        bookedByName: "Company Rule",
        bookedByEmail: "",
        division: "All",
        location: "Hosur",
        date: dateStr,
        startTime: "13:00",
        endTime: "13:45",
        status: "Blocked",
        reason: "Lunch Break (1:00 PM - 1:45 PM)",
        adminComments: "",
        isLunchBreak: true
      });
    });
    return list;
  }, [bookings, currentDate]);`;

const newActiveBookings = `  // Filter bookings for current views
  const activeBookings = useMemo(() => {
    const list = bookings.filter(b => b.status !== "Rejected" && b.status !== "Cancelled");
    const viewDates = new Set();
    viewDates.add(selectedDate);
    viewDates.add(getLocalDateString(new Date()));
    viewDates.forEach(dateStr => {
      list.push({
        _id: \`lunch-\${dateStr}\`,
        title: "Lunch Break",
        bookedBy: "SYSTEM",
        bookedByName: "Company Rule",
        bookedByEmail: "",
        division: "All",
        location: "Hosur",
        date: dateStr,
        startTime: "13:00",
        endTime: "13:45",
        status: "Blocked",
        reason: "Lunch Break (1:00 PM - 1:45 PM)",
        adminComments: "",
        isLunchBreak: true
      });
    });
    return list;
  }, [bookings, selectedDate]);`;

content = content.replace(oldActiveBookings, newActiveBookings);

// 3. Replace navigateDate
const oldNavigateDate = `  const navigateDate = (direction) => {
    const newD = new Date(currentDate);
    if (viewMode === "day") {
      newD.setDate(currentDate.getDate() + direction);
    } else if (viewMode === "week") {
      newD.setDate(currentDate.getDate() + direction * 7);
    } else if (viewMode === "month") {
      newD.setMonth(currentDate.getMonth() + direction);
    }
    setCurrentDate(newD);
  };`;

content = content.replace(oldNavigateDate, "");

// 4. Replace layout
const layoutStartIndex = content.indexOf('  return (\n    <div className="min-h-screen');
const layoutEndIndex = content.indexOf('      {/* BOOKING MODAL */}');

if (layoutStartIndex !== -1 && layoutEndIndex !== -1) {
  const newLayout = \`  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-6 pb-24">
      {/* Header section */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-black text-slate-900">Office Sync</h1>
        <div className="flex gap-3">
          {canBook && (
            <button
              onClick={() => setBookingModalOpen(true)}
              className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5 px-5 rounded-xl transition shadow flex items-center gap-2"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Book Room</span>
            </button>
          )}
          {isHRorAdmin && (
            <button
              onClick={() => setBlockModalOpen(true)}
              className="bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm py-2.5 px-5 rounded-xl border border-slate-300 transition shadow-sm flex items-center gap-2"
            >
              <Lock size={15} className="text-rose-500" />
              <span className="hidden sm:inline">Block Slot</span>
            </button>
          )}
        </div>
      </div>

      {/* Room Info Banner (like mobile infoCard) */}
      <div className="bg-[#4F1A6F] rounded-2xl p-5 md:p-6 mb-6 shadow-md text-white border border-[#3e1458]">
        <div className="flex items-center gap-3 mb-2">
          <Building size={24} className="text-white" />
          <h2 className="text-lg font-bold">Swaminathan Conference Room</h2>
        </div>
        <p className="text-[#E2E8F0] text-xs font-medium mb-4">
          Cap: 12-15 Seats • TV Display • Whiteboard • Hosur Branch
        </p>

        {/* Pulse Status */}
        <div className={\`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border \${
            currentRoomStatus.status === "Available"
              ? "bg-emerald-500/20 border-emerald-500/40"
              : ["Blocked", "Occupied"].includes(currentRoomStatus.status)
                ? "bg-rose-500/20 border-rose-500/40"
                : "bg-amber-500/20 border-amber-500/40"
          }\`}>
          <span className="relative flex h-2.5 w-2.5">
            <span className={\`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 \${
                currentRoomStatus.status === "Available" ? "bg-emerald-400" :
                ["Blocked", "Occupied"].includes(currentRoomStatus.status) ? "bg-rose-400" : "bg-amber-400"
              }\`}></span>
            <span className={\`relative inline-flex rounded-full h-2.5 w-2.5 \${
                currentRoomStatus.status === "Available" ? "bg-emerald-500" :
                ["Blocked", "Occupied"].includes(currentRoomStatus.status) ? "bg-rose-500" : "bg-amber-500"
              }\`}></span>
          </span>
          <span className="text-xs font-bold uppercase tracking-wide">
            {currentRoomStatus.status}: {currentRoomStatus.label}
          </span>
        </div>
      </div>

      {/* 7-Day Tabs Selection */}
      <div className="flex overflow-x-auto gap-3 pb-4 mb-2 no-scrollbar">
        {dateTabs.map(t => {
          const isActive = selectedDate === t.dateString;
          return (
            <button
              key={t.dateString}
              onClick={() => setSelectedDate(t.dateString)}
              className={\`min-w-[70px] rounded-2xl py-3 px-2 flex flex-col items-center justify-center border transition-all \${
                isActive 
                  ? "bg-[#4F1A6F] border-[#4F1A6F] shadow-md shadow-[#4F1A6F]/20" 
                  : "bg-white border-slate-200 hover:border-slate-300"
              }\`}
            >
              <span className={\`text-[11px] font-medium mb-1 \${isActive ? "text-indigo-100" : "text-slate-500"}\`}>
                {t.dayName}
              </span>
              <span className={\`text-lg font-black leading-none mb-1 \${isActive ? "text-white" : "text-slate-800"}\`}>
                {t.dayNum}
              </span>
              <span className={\`text-[11px] font-medium \${isActive ? "text-indigo-100" : "text-slate-500"}\`}>
                {t.monthName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bookings List */}
      <div className="mt-2">
        <h3 className="text-slate-800 text-base font-bold mb-4">Schedules & Reservations</h3>
        
        {loadingBookings ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
          </div>
        ) : (
          <div className="space-y-4">
            {(() => {
              const selectedDayBookings = activeBookings
                .filter(b => b.date === selectedDate)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));

              if (selectedDayBookings.length === 0) {
                return (
                  <div className="flex flex-col items-center py-16 text-slate-400">
                    <CalendarDays size={48} className="mb-4 opacity-50" />
                    <p className="font-medium">No reservations scheduled for this day.</p>
                  </div>
                );
              }

              return selectedDayBookings.map(b => {
                const isOwner = currentUser && b.bookedBy === currentUser.employeeId;
                
                let statusColorClass = "bg-amber-100 text-amber-700";
                if (b.status === "Approved") statusColorClass = "bg-emerald-100 text-emerald-700";
                if (b.status === "Blocked") statusColorClass = "bg-slate-200 text-slate-700";
                if (b.status === "Rejected" || b.status === "Cancelled") statusColorClass = "bg-rose-100 text-rose-700";
                if (b.isLunchBreak) statusColorClass = "bg-amber-100 text-amber-700";

                return (
                  <div key={b._id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col gap-3">
                    <div className="flex justify-between items-start">
                      <span className="text-[#4F1A6F] font-black text-sm">
                        {formatTime(b.startTime)} - {formatTime(b.endTime)}
                      </span>
                      <span className={\`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider \${statusColorClass}\`}>
                        {b.status}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-black text-slate-900 text-base mb-1">{b.title}</h4>
                      <p className="text-xs text-slate-500 font-bold mb-1">
                        Booked by: {b.bookedByName || 'Unknown'} ({b.division || 'All'})
                      </p>
                      {b.reason && (
                        <p className="text-xs text-slate-600">
                          <span className="font-bold">Reason:</span> {b.reason}
                        </p>
                      )}
                      {b.adminComments && (
                        <p className="text-xs text-slate-600 mt-1">
                          <span className="font-bold">Comments:</span> {b.adminComments}
                        </p>
                      )}
                    </div>

                    {/* Action buttons */}
                    {(isOwner || isHRorAdmin) && b.status !== "Cancelled" && b.status !== "Rejected" && (
                      <div className="flex gap-2 mt-2 pt-3 border-t border-slate-100">
                        {isHRorAdmin && b.status === "Pending" && (
                          <>
                            <button
                              onClick={() => handleStatusUpdate(b._id, "Approved", "")}
                              className="bg-emerald-50 text-emerald-650 hover:bg-emerald-100 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1"
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(b._id, "Rejected", "")}
                              className="bg-rose-50 text-rose-650 hover:bg-rose-100 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1"
                            >
                              <X size={14} /> Reject
                            </button>
                          </>
                        )}
                        {(isOwner || isHRorAdmin) && (
                           <button
                             onClick={() => {
                               if(window.confirm("Are you sure you want to cancel/delete this booking?")) {
                                 handleStatusUpdate(b._id, "Cancelled", "Cancelled by user");
                               }
                             }}
                             className="bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ml-auto"
                           >
                             <RotateCcw size={14} /> Cancel
                           </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        )}
      </div>

  content = content.substring(0, layoutStartIndex) + newLayout + content.substring(layoutEndIndex);
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully updated OfficeSync.jsx');
