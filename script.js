// ── CONFIGURATION & STATE ──
const BTECH_START = new Date('2025-06-19'); // Adjusted to end 1st year in June 2026
let currentYear = getYearNum(new Date());

function getSemester(date) {
  const d = new Date(date);
  const msSinceStart = d - BTECH_START;
  const monthsSinceStart = msSinceStart / (30.44 * 24 * 3600 * 1000);
  const yearIdx = Math.floor(monthsSinceStart / 12);
  const monthInYear = monthsSinceStart % 12;
  const semIdx = monthInYear < 6 ? 1 : 2;
  return { year: yearIdx + 1, sem: semIdx };
}
let filter = 'all';
let logs = JSON.parse(localStorage.getItem('btrack_logs') || '[]');

// ── CORE UTILITIES ──
function getYearNum(date) {
  const d = new Date(date);
  const ms = d - BTECH_START;
  if (ms < 0) return 1;
  return Math.min(4, Math.floor(ms / (365.25 * 24 * 3600 * 1000)) + 1);
}

function yearRange(y) {
  const start = new Date(BTECH_START);
  start.setFullYear(BTECH_START.getFullYear() + y - 1);
  const end = new Date(start);
  end.setFullYear(start.getFullYear() + 1);
  return { start, end };
}

function toISO(d) { return d.toISOString().split('T')[0]; }

const getDayOfWeek = d => new Date(d + 'T12:00:00').getDay(); // 0=Sun
const isWeekend = d => { const w = getDayOfWeek(d); return w === 0 || w === 6; };
const getGoal = d => isWeekend(d) ? 9 : 6;
const hasMetGoal = e => e.hours >= getGoal(e.date);

function save() {
  localStorage.setItem('btrack_logs', JSON.stringify(logs));
  render();
}

// ── UI RENDERING ──

function renderYearTabs() {
  const wrap = document.getElementById('yearTabs');
  wrap.innerHTML = '';
  for (let y = 1; y <= 4; y++) {
    const b = document.createElement('button');
    b.className = `year-tab ${y === currentYear ? 'active' : ''}`;
    b.textContent = `Year ${y}`;
    b.onclick = () => {
      currentYear = y;
      render();
    };
    wrap.appendChild(b);
  }
}

function logsForYear(y) {
  const { start, end } = yearRange(y);
  return logs.filter(e => {
    const d = new Date(e.date + 'T12:00:00');
    return d >= start && d < end;
  });
}

function renderStats() {
  const yl = logsForYear(currentYear);
  const total = yl.reduce((s, e) => s + e.hours, 0);
  const days = yl.length;
  const met = yl.filter(hasMetGoal).length;

  document.getElementById('statTotal').textContent = total % 1 === 0 ? total : total.toFixed(1);
  document.getElementById('statDays').textContent = days;
  document.getElementById('statGoal').textContent = days ? Math.round(met / days * 100) + '%' : '—';
  document.getElementById('statAvg').textContent = days ? (total / days).toFixed(1) : '0';

  // Year Timeline Progress
  const { start, end } = yearRange(currentYear);
  const now = new Date();
  const pct = Math.min(100, Math.max(0, Math.floor(((now - start) / (end - start)) * 100)));
  
  const currentStatus = getSemester(now);
  const progressBar = document.getElementById('yearProgressBar');
  progressBar.style.width = pct + '%';
  
  const progressText = currentYear === currentStatus.year 
    ? `Currently in Year ${currentStatus.year}, Semester ${currentStatus.sem}` 
    : `Tracking Year ${currentYear}`;
    
  document.getElementById('yearProgressLeft').textContent = progressText;
  document.getElementById('yearProgressPct').textContent = `${pct}% of the year complete`;
}

function renderWeek() {
  const wrap = document.getElementById('weekBars');
  wrap.innerHTML = '';
  const today = new Date();
  const todayStr = toISO(today);
  const currentDay = today.getDay(); // 0=Sun
  const daysLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  for (let i = 0; i < 7; i++) {
    // Relative to Monday(1) start
    const mondayOffset = (currentDay === 0 ? 7 : currentDay) - 1;
    const diff = i - mondayOffset;
    const d = new Date(today);
    d.setDate(today.getDate() + diff);
    const ds = toISO(d);
    
    const entry = logs.find(e => e.date === ds);
    const hrs = entry ? entry.hours : 0;
    const tgt = getGoal(ds);
    const maxH = 12; // Visual scale factor
    const pct = Math.min(100, (hrs / maxH) * 100);
    const isToday = ds === todayStr;

    const col = document.createElement('div');
    col.className = `day-col ${isToday ? 'day-today' : ''}`;
    
    let fillClass = hrs === 0 ? 'empty' : hrs >= tgt ? 'goal' : 'partial';

    col.innerHTML = `
      <div class="day-label">${daysLabels[i]}</div>
      <div class="bar-outer" title="${ds}: ${hrs}h logged">
        <div class="bar-fill ${fillClass}" style="height:${pct}%"></div>
      </div>
      <div class="day-hrs">${hrs > 0 ? hrs + 'h' : '—'}</div>
    `;
    wrap.appendChild(col);
  }
}

function renderLog() {
  const list = document.getElementById('logList');
  list.innerHTML = '';
  const yl = logsForYear(currentYear)
    .filter(e => {
      if (filter === 'met') return hasMetGoal(e);
      if (filter === 'miss') return !hasMetGoal(e);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  if (!yl.length) {
    list.innerHTML = `
      <div class="empty-state" style="text-align:center; padding: 40px; color: var(--muted);">
        <p>No activity recorded for this period.</p>
      </div>`;
    return;
  }

  yl.forEach(e => {
    const d = new Date(e.date + 'T12:00:00');
    const dayName = d.toLocaleDateString('en-US', { day: '2-digit' });
    const monthName = d.toLocaleDateString('en-US', { month: 'short' });
    const tgt = getGoal(e.date);
    
    let chip = 'red';
    if (e.hours >= tgt) chip = 'green';
    else if (e.hours >= tgt * 0.7) chip = 'gold';

    const item = document.createElement('div');
    item.className = 'log-item';
    item.innerHTML = `
      <div class="log-date">
        <div class="day">${dayName}</div>
        <div class="month">${monthName}</div>
      </div>
      <div class="log-content">
        <div class="log-info-row">
          <span class="badge ${isWeekend(e.date) ? 'secondary' : 'primary'}">${isWeekend(e.date) ? 'Weekend' : 'Weekday'}</span>
          <span class="log-hrs-badge ${chip}">${e.hours}h / ${tgt}h target</span>
          <span>${e.hours >= tgt ? '✅' : '⚡'}</span>
        </div>
        <div class="log-notes">${e.notes || 'Reflection omitted.'}</div>
        <button class="log-delete" onclick="deleteEntry('${e.date}')">Remove Entry</button>
      </div>
    `;
    list.appendChild(item);
  });
}

function renderHeatmap() {
  const wrap = document.getElementById('heatmap');
  wrap.innerHTML = '';
  const { start } = yearRange(currentYear);
  const todayDate = toISO(new Date());

  const logMap = {};
  logsForYear(currentYear).forEach(e => logMap[e.date] = e.hours);

  // Align start to the nearest Monday
  const startCursor = new Date(start);
  const startDay = startCursor.getDay();
  startCursor.setDate(startCursor.getDate() - (startDay === 0 ? 6 : startDay - 1));

  for (let w = 0; w < 53; w++) {
    const col = document.createElement('div');
    col.className = 'heatmap-col';
    for (let d = 0; d < 7; d++) {
      const cur = new Date(startCursor);
      cur.setDate(startCursor.getDate() + w * 7 + d);
      const ds = toISO(cur);
      
      const hrs = logMap[ds] || 0;
      let level = 'h0';
      if (hrs > 0 && ds <= todayDate) {
        const tgt = getGoal(ds);
        if (hrs >= tgt) level = 'h3';
        else if (hrs >= tgt * 0.7) level = 'h2';
        else level = 'h1';
      }

      const cell = document.createElement('div');
      cell.className = `heatmap-cell ${level}`;
      cell.title = `${ds}: ${hrs} hours`;
      col.appendChild(cell);
    }
    wrap.appendChild(col);
  }
}

// ── FORM HANDLERS ──

function initForm() {
  const dateInput = document.getElementById('entryDate');
  dateInput.value = toISO(new Date());
  
  dateInput.addEventListener('change', updateGoalFeedback);
  document.getElementById('entryHours').addEventListener('input', updateGoalFeedback);
  
  updateGoalFeedback();
}

function updateGoalFeedback() {
  const dateStr = document.getElementById('entryDate').value;
  const hrs = parseFloat(document.getElementById('entryHours').value) || 0;
  const tgt = getGoal(dateStr);
  
  const feedback = document.getElementById('goalBadge');
  if (hrs >= tgt) {
    feedback.className = 'goal-status meet';
    feedback.textContent = `🎯 Goal Reached (≥${tgt}h)`;
  } else {
    feedback.className = 'goal-status miss';
    feedback.textContent = `Target: ${tgt}h`;
  }
}

function addEntry() {
  const date = document.getElementById('entryDate').value;
  const hours = parseFloat(document.getElementById('entryHours').value);
  const notes = document.getElementById('entryNotes').value.trim();

  if (!date) return alert('Select a date.');
  if (isNaN(hours) || hours <= 0) return alert('Enter valid work hours.');
  
  // Overwrite check
  if (logs.find(e => e.date === date)) {
    if (!confirm('You already have a log for this day. Replace it?')) return;
    logs = logs.filter(e => e.date !== date);
  }

  logs.push({ date, hours, notes });
  
  // Visual feedback
  const btn = document.querySelector('.btn-submit');
  const oldText = btn.innerHTML;
  btn.innerHTML = '✨ Committed!';
  setTimeout(() => btn.innerHTML = oldText, 2000);

  save();
  document.getElementById('entryNotes').value = '';
  document.getElementById('entryHours').value = '';
  updateGoalFeedback();
}

function deleteEntry(date) {
  if (!confirm('Are you sure you want to delete this log?')) return;
  logs = logs.filter(e => e.date !== date);
  save();
}

function setFilter(f, btn) {
  filter = f;
  document.querySelectorAll('.filter-tag').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderLog();
}

function updateHeaderDate() {
  const options = { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' };
  document.getElementById('headerDate').textContent = new Date().toLocaleDateString('en-US', options);
}

// ── INITIALIZATION ──
function render() {
  renderYearTabs();
  renderStats();
  renderWeek();
  renderLog();
  renderHeatmap();
}

const initialize = () => {
    updateHeaderDate();
    initForm();
    render();
};

window.onload = initialize;
