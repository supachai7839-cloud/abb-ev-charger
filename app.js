/**
 * EV Charger Package Brochure & Cloud Realtime Sync Application
 * Supports selectable standard cable lengths: 10m and 15m across all 4 packages
 */

let currentActiveTab = 'overview';
let selectedCableLength = 10; // ค่าเริ่มต้น: 10 เมตร (สลับเป็น 15 เมตรได้ทันที)
let currentEstimatesList = [];
let editingEstimateId = null;

const AVAILABLE_CABLE_LENGTHS = [10, 15];

document.addEventListener('DOMContentLoaded', () => {
  initBrochureApp();
  initCloudSyncIntegration();
});

function initBrochureApp() {
  injectLengthSwitcherStyles();
  injectGlobalLengthSwitcher();
  injectCalculatorLengthSelector();
  renderAllLengthDependentViews();
  setupNavigationTabs();
  setupCostEstimator();
  setupImageModal();
  setupPrintButtons();
}

/**
 * Helpers for dynamic cable length (10m / 15m) pricing & text
 */
function getPackagePrice(pkg, length = selectedCableLength) {
  if (pkg.pricingByLength && pkg.pricingByLength[length] != null) {
    return pkg.pricingByLength[length];
  }
  return pkg.billingPrice;
}

function formatLengthText(text, length = selectedCableLength) {
  if (!text) return '';
  return String(text)
    .replace(/\b(10|15)(\s*เมตร)/g, `${length}$2`)
    .replace(/\b(10|15)(\s*ม\.)/g, `${length}$2`);
}

function getBillingNoteForLength(pkg, length = selectedCableLength) {
  const price = getPackagePrice(pkg, length).toLocaleString();
  if (pkg.billingType === 'customer') {
    const wireHint = pkg.id === 'pkg2_3p' ? 'สายไฟ 16 ตร.มม. 5 เส้น' : 'สายไฟ 16 ตร.มม.';
    return `ลูกค้ารับผิดชอบค่าใช้จ่ายเองหน้างาน ${price} บาท (${wireHint} ยาว ${length} เมตร)`;
  }
  return `ราคาวางบิลกับบริษัท ${price} บาท (อุปกรณ์ครบเซ็ต ${length} เมตร)`;
}

/**
 * Switch cable length (10m / 15m) and re-render all views in sync
 */
function setCableLength(length) {
  const parsed = Number(length);
  if (!AVAILABLE_CABLE_LENGTHS.includes(parsed)) return;

  selectedCableLength = parsed;
  renderAllLengthDependentViews();
  updateCalculatorPackageOptions();
  calculateEstimate();
  updateLengthSwitcherButtonsUI();
}

function renderAllLengthDependentViews() {
  syncNavTabPricesAndTerms();
  renderOverviewCards();
  renderDetailedPackages();
  renderComparisonTable();

  // Keep active detail view visible after re-render
  if (currentActiveTab && currentActiveTab !== 'overview' && currentActiveTab !== 'history') {
    const activeDetail = document.getElementById(`view_${currentActiveTab}`);
    if (activeDetail) activeDetail.classList.add('active');
  }
}

/**
 * Inject CSS for 10m / 15m Switcher UI
 */
function injectLengthSwitcherStyles() {
  if (document.getElementById('lengthSwitcherStyles')) return;
  const style = document.createElement('style');
  style.id = 'lengthSwitcherStyles';
  style.textContent = `
    .length-switcher-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      background: #ffffff;
      border: 1px solid var(--border-blue, #bfdbfe);
      border-radius: var(--radius-lg, 14px);
      padding: 12px 18px;
      margin-bottom: 18px;
      box-shadow: var(--shadow-sm, 0 2px 8px rgba(15, 76, 129, 0.06));
    }
    .length-switcher-label {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 14.5px;
      color: var(--primary-900, #0f172a);
    }
    .length-switcher-sub {
      font-size: 12.5px;
      font-weight: 400;
      color: var(--text-muted, #64748b);
    }
    .length-pill-group {
      display: inline-flex;
      background: #e2e8f0;
      padding: 4px;
      border-radius: 999px;
      gap: 4px;
    }
    .length-pill-btn {
      border: none;
      background: transparent;
      color: #334155;
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: 13.5px;
      font-weight: 600;
      padding: 7px 18px;
      border-radius: 999px;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .length-pill-btn:hover {
      color: var(--primary-800, #0f4c81);
    }
    .length-pill-btn.active {
      background: var(--primary-700, #0f4c81);
      color: #ffffff;
      box-shadow: 0 2px 6px rgba(15, 76, 129, 0.3);
    }
    .inline-len-toggle {
      display: inline-flex;
      background: rgba(15, 76, 129, 0.1);
      padding: 3px;
      border-radius: 999px;
      gap: 3px;
      margin-top: 8px;
    }
    .inline-len-btn {
      border: none;
      background: transparent;
      color: var(--primary-900, #0f172a);
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: 12px;
      font-weight: 700;
      padding: 4px 12px;
      border-radius: 999px;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .inline-len-btn.active {
      background: var(--primary-700, #0f4c81);
      color: #ffffff;
      box-shadow: 0 1px 4px rgba(15, 76, 129, 0.25);
    }
    .calc-len-group {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .calc-len-btn {
      border: 1.5px solid rgba(255, 255, 255, 0.35);
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: 14px;
      font-weight: 700;
      padding: 10px 12px;
      border-radius: 10px;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .calc-len-btn:hover {
      background: rgba(255, 255, 255, 0.22);
    }
    .calc-len-btn.active {
      background: #ffffff;
      color: #0f4c81;
      border-color: #ffffff;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.18);
    }
    @media print {
      .length-switcher-bar,
      .inline-len-toggle {
        display: none !important;
      }
    }
  `;
  document.head.appendChild(style);
}

/**
 * Inject Global 10m / 15m Switcher bar above the navigation tabs
 */
function injectGlobalLengthSwitcher() {
  if (document.getElementById('globalLengthSwitcher')) return;
  const nav = document.querySelector('.nav-tab-container');
  if (!nav || !nav.parentNode) return;

  const bar = document.createElement('div');
  bar.id = 'globalLengthSwitcher';
  bar.className = 'length-switcher-bar';
  bar.innerHTML = `
    <div class="length-switcher-label">
      <span>📏 เลือกระยะสายไฟและท่อมาตรฐานในแพ็คเกจ:</span>
      <span class="length-switcher-sub">(สลับดูราคาและสเปกทั้ง 4 แพ็คเกจได้ทันที)</span>
    </div>
    <div class="length-pill-group" role="group" aria-label="เลือกระยะสายไฟ">
      <button type="button" class="length-pill-btn" data-length="10" onclick="setCableLength(10)">
        ⚡ ความยาว 10 เมตร
      </button>
      <button type="button" class="length-pill-btn" data-length="15" onclick="setCableLength(15)">
        ⚡ ความยาว 15 เมตร
      </button>
    </div>
  `;
  nav.parentNode.insertBefore(bar, nav);
  updateLengthSwitcherButtonsUI();
}

/**
 * Inject 10m / 15m Selector inside the Cost Estimator grid
 */
function injectCalculatorLengthSelector() {
  if (document.getElementById('calcCableLengthCard')) return;
  const pkgSelect = document.getElementById('calcPackageSelect');
  const pkgCard = pkgSelect?.closest('.calc-input-card');
  if (!pkgCard || !pkgCard.parentNode) return;

  const lenCard = document.createElement('div');
  lenCard.id = 'calcCableLengthCard';
  lenCard.className = 'calc-input-card';
  lenCard.innerHTML = `
    <label class="calc-label">ระยะความยาวสายในแพ็คเกจ:</label>
    <div class="calc-len-group" role="group" aria-label="เลือกระยะสายในเครื่องคำนวณ">
      <button type="button" class="calc-len-btn" data-length="10" onclick="setCableLength(10)">10 เมตร</button>
      <button type="button" class="calc-len-btn" data-length="15" onclick="setCableLength(15)">15 เมตร</button>
    </div>
  `;
  pkgCard.parentNode.insertBefore(lenCard, pkgCard.nextSibling);
  updateLengthSwitcherButtonsUI();
}

function updateLengthSwitcherButtonsUI() {
  document.querySelectorAll('[data-length]').forEach(btn => {
    const len = Number(btn.dataset.length);
    if (len === selectedCableLength) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

/**
 * Sync static Nav Tab prices & Footer terms with BROCHURE_DATA and selectedCableLength
 */
function syncNavTabPricesAndTerms() {
  BROCHURE_DATA.packages.forEach(pkg => {
    const tabSub = document.querySelector(`.nav-tab[data-target="${pkg.id}"] .tab-sub`);
    if (tabSub) {
      const label = pkg.billingType === 'customer' ? 'ชำระหน้างาน' : 'ราคาวางบิล';
      const price = getPackagePrice(pkg, selectedCableLength);
      tabSub.innerText = `${label} ${price.toLocaleString()} บ. (${selectedCableLength} ม.)`;
    }
  });

  const termsList = document.querySelector('.terms-list');
  if (termsList) {
    const items = termsList.querySelectorAll('li');
    if (items[0]) {
      items[0].innerText = `ราคานี้รวมค่าอุปกรณ์มาตรฐานตามที่ระบุในแต่ละแพ็คเกจ สามารถเลือกระยะสายไฟฟ้า THW และท่อร้อยสายไฟมาตรฐานได้ 2 แบบ คือ 10 เมตร และ 15 เมตร (กำลังแสดงแบบ ${selectedCableLength} เมตร)`;
    }
    if (items[1]) {
      items[1].innerText = `กรณีระยะหน้างานเกินกว่าแพ็คเกจที่เลือก (${selectedCableLength} เมตร) จะคิดค่าใช้จ่ายตามอัตราค่าสายไฟและท่อส่วนเกินที่ระบุในรายการเพิ่มเติม`;
    }
  }
}

/**
 * Initialize Supabase Cloud Sync UI & Realtime listeners
 */
function initCloudSyncIntegration() {
  updateSyncStatusUI();

  // Listen to realtime updates from Supabase or LocalStorage
  if (window.cloudSync) {
    window.cloudSync.onUpdate((payload) => {
      console.log('🔄 Data change detected, refreshing history list...');
      refreshHistoryData(false);
      showToast('⚡ ข้อมูลมีการอัปเดตแบบเรียลไทม์', 'info');
    });
  }

  // Load initial estimates
  refreshHistoryData();
}

function updateSyncStatusUI() {
  const syncDot = document.getElementById('syncDot');
  const syncText = document.getElementById('syncStatusText');
  const config = window.cloudSync ? window.cloudSync.getConfig() : { url: '', key: '' };

  if (window.cloudSync && window.cloudSync.isConnected) {
    if (syncDot) {
      syncDot.className = 'status-dot';
    }
    if (syncText) {
      syncText.innerText = '🟢 Cloud Realtime เชื่อมต่อแล้ว';
    }
  } else if (config.url && config.key) {
    if (syncDot) {
      syncDot.className = 'status-dot offline';
    }
    if (syncText) {
      syncText.innerText = '🟡 กำลังเชื่อมต่อ Cloud...';
    }
  } else {
    if (syncDot) {
      syncDot.className = 'status-dot offline';
    }
    if (syncText) {
      syncText.innerText = '⚙️ คลิกเพื่อตั้งค่า Cloud Sync';
    }
  }
}

/**
 * Render 4 Package cards in the Overview section
 */
function renderOverviewCards() {
  const container = document.getElementById('overviewGrid');
  if (!container) return;

  container.innerHTML = BROCHURE_DATA.packages.map(pkg => {
    const price = getPackagePrice(pkg, selectedCableLength);
    const billingNote = getBillingNoteForLength(pkg, selectedCableLength);
    const wireModel = formatLengthText(pkg.equipment[3].model, selectedCableLength);
    const conduitModel = formatLengthText(pkg.equipment[4].model, selectedCableLength);

    return `
      <div class="pkg-card" data-pkg-id="${pkg.id}">
        <div class="pkg-card-header">
          <span class="pkg-tag-badge ${pkg.badgeClass}">${pkg.phaseTag} • ${selectedCableLength} ม.</span>
          <h3 class="pkg-card-title">${pkg.sheetName}</h3>
          <div class="pkg-card-phase">${pkg.circuitNumber} / ${pkg.phaseType}</div>
        </div>

        <div class="pkg-price-banner">
          <span class="pkg-price-label">${pkg.billingType === 'customer' ? 'ลูกค้ารับผิดชอบหน้างาน' : 'ราคาวางบิลบริษัท'}</span>
          <div class="pkg-price-val">
            ฿${price.toLocaleString()} <span>บาท</span>
          </div>
          <div class="pkg-price-sub">${billingNote}</div>
          <div class="inline-len-toggle">
            <button type="button" class="inline-len-btn ${selectedCableLength === 10 ? 'active' : ''}" data-length="10" onclick="setCableLength(10)">10 ม.</button>
            <button type="button" class="inline-len-btn ${selectedCableLength === 15 ? 'active' : ''}" data-length="15" onclick="setCableLength(15)">15 ม.</button>
          </div>
        </div>

        <div class="pkg-card-body">
          <ul class="pkg-features-list">
            <li>
              <span class="check-icon">✓</span>
              <span><strong>ตู้ & เมน:</strong> ${pkg.equipment[0].name} (${pkg.equipment[0].standard})</span>
            </li>
            <li>
              <span class="check-icon">✓</span>
              <span><strong>เบรกเกอร์ MCB:</strong> ${pkg.equipment[1].name} (${pkg.equipment[1].standard})</span>
            </li>
            <li>
              <span class="check-icon">✓</span>
              <span><strong>กันไฟดูด RCCB:</strong> ${pkg.equipment[2].name} (${pkg.equipment[2].standard})</span>
            </li>
            <li>
              <span class="check-icon">✓</span>
              <span><strong>สายไฟ:</strong> ${wireModel}</span>
            </li>
            <li>
              <span class="check-icon">✓</span>
              <span><strong>ท่อร้อยสาย:</strong> ${conduitModel}</span>
            </li>
          </ul>

          <div class="pkg-preview-thumbs">
            ${pkg.equipment.slice(0, 4).map(eq => `
              <div class="preview-thumb" title="${eq.name}">
                <img src="${eq.image}" alt="${formatLengthText(eq.alt, selectedCableLength)}" loading="lazy">
              </div>
            `).join('')}
          </div>
        </div>

        <div class="pkg-card-footer">
          <button class="btn btn-primary" style="width: 100%;" onclick="switchTab('${pkg.id}')">
            ดูรายละเอียดแพ็คเกจนี้ →
          </button>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Render Detailed Views for all 4 packages
 */
function renderDetailedPackages() {
  const container = document.getElementById('detailedPackagesContainer');
  if (!container) return;

  container.innerHTML = BROCHURE_DATA.packages.map(pkg => {
    const price = getPackagePrice(pkg, selectedCableLength);
    const wireSummary = formatLengthText(pkg.specSummary.wireSize, selectedCableLength);
    const conduitSummary = formatLengthText(pkg.specSummary.conduitSize, selectedCableLength);

    return `
      <div id="view_${pkg.id}" class="detail-view-container">
        <!-- Package Hero Banner -->
        <div class="pkg-hero-banner">
          <div class="hero-left">
            <span class="hero-circuit-badge ${pkg.badgeClass}">
              ⚡ ${pkg.sheetName} — ${pkg.badgeText} (สาย ${selectedCableLength} ม.)
            </span>
            <h2 class="pkg-hero-title">แพ็คเกจติดตั้งตู้ไฟ EV Charger (${pkg.phaseType})</h2>
            <p class="pkg-hero-desc">${pkg.targetApplication}</p>
          </div>

          <div class="hero-right-price">
            <div class="hero-price-label">${pkg.billingType === 'customer' ? 'ลูกค้ารับผิดชอบค่าใช้จ่ายเองหน้างาน' : 'ราคาวางบิลกับบริษัท'}</div>
            <div class="hero-price-amount">฿${price.toLocaleString()} <span style="font-size: 16px; color: var(--text-muted);">บาท</span></div>
            <div class="hero-price-note">✓ รวมค่าอุปกรณ์มาตรฐานครบเซ็ต (สาย ${selectedCableLength} ม.)</div>
            <div class="inline-len-toggle">
              <button type="button" class="inline-len-btn ${selectedCableLength === 10 ? 'active' : ''}" data-length="10" onclick="setCableLength(10)">ระยะ 10 ม. (฿${getPackagePrice(pkg, 10).toLocaleString()})</button>
              <button type="button" class="inline-len-btn ${selectedCableLength === 15 ? 'active' : ''}" data-length="15" onclick="setCableLength(15)">ระยะ 15 ม. (฿${getPackagePrice(pkg, 15).toLocaleString()})</button>
            </div>
          </div>
        </div>

        <!-- Quick Specs Strip -->
        <div class="specs-quick-grid">
          <div class="spec-quick-card">
            <div class="spec-quick-icon">🔌</div>
            <div>
              <div class="spec-quick-title">พิกัดกำลังไฟฟ้า / การรองรับ</div>
              <div class="spec-quick-val">${pkg.specSummary.capacity}</div>
            </div>
          </div>
          <div class="spec-quick-card">
            <div class="spec-quick-icon">⚡</div>
            <div>
              <div class="spec-quick-title">ขนาดสายไฟ THW มาตรฐาน</div>
              <div class="spec-quick-val">${wireSummary}</div>
            </div>
          </div>
          <div class="spec-quick-card">
            <div class="spec-quick-icon">🛡️</div>
            <div>
              <div class="spec-quick-title">ท่อร้อยสายไฟสีขาว</div>
              <div class="spec-quick-val">${conduitSummary}</div>
            </div>
          </div>
          <div class="spec-quick-card">
            <div class="spec-quick-icon">🏆</div>
            <div>
              <div class="spec-quick-title">มาตรฐานและแบรนด์อุปกรณ์</div>
              <div class="spec-quick-val">${pkg.specSummary.breakerBrand}</div>
            </div>
          </div>
        </div>

        <!-- Equipment Grid Section -->
        <div class="section-title-wrap">
          <h3 class="section-title">รายการอุปกรณ์มาตรฐานในแพ็คเกจ (Equipment List)</h3>
          <span style="font-size: 13px; color: var(--text-muted);">คลิกที่รูปภาพเพื่อดูภาพขยาย</span>
        </div>

        <div class="equipment-grid">
          ${pkg.equipment.map(eq => {
            const eqModel = formatLengthText(eq.model, selectedCableLength);
            const eqAlt = formatLengthText(eq.alt, selectedCableLength);
            return `
            <div class="equipment-card">
              <div class="equipment-img-box" onclick="openImageModal('${eq.image}', '${eq.name}', '${escapeHtml(eqModel)}')">
                <img src="${eq.image}" alt="${eqAlt}" loading="lazy">
                <div class="zoom-badge">🔍 ซูมดูรูป</div>
              </div>
              <div class="equipment-info">
                <div class="equip-header">
                  <span class="equip-item-number">${eq.id}</span>
                  <h4 class="equip-name">${eq.name}</h4>
                </div>
                <div class="equip-model">${eqModel}</div>
                <ul class="equip-specs-list">
                  ${eq.specs.map(s => `<li>${formatLengthText(s, selectedCableLength)}</li>`).join('')}
                </ul>
                <div class="equip-footer">
                  <span class="equip-standard-tag">${eq.standard}</span>
                </div>
              </div>
            </div>
          `;
          }).join('')}
        </div>

        <!-- Extra Items & Add-ons Section -->
        <div class="extra-items-card">
          <div class="extra-items-header">
            <div class="extra-items-title">
              <span>📋</span> รายการที่นอกเหนือเพิ่มเติมจากแพ็คเกจ (Extra Optional Items)
            </div>
            <span style="font-size: 12px; color: var(--primary-700); font-weight: 600;">คิดราคาตามระยะและหน้างานจริง</span>
          </div>
          <table class="extra-table">
            <thead>
              <tr>
                <th style="width: 50px;">ลำดับ</th>
                <th>รายการอุปกรณ์ / งานเพิ่มเติม</th>
                <th style="width: 180px; text-align: right;">ราคาต่อหน่วย</th>
              </tr>
            </thead>
            <tbody>
              ${pkg.extraItems.map((ex, idx) => `
                <tr>
                  <td><strong>${idx + 1}</strong></td>
                  <td>
                    <div class="extra-item-name">${ex.item}</div>
                    ${ex.note ? `<div class="extra-item-note">${ex.note}</div>` : ''}
                  </td>
                  <td class="extra-price-tag">
                    ${ex.price.toLocaleString()} ${ex.unit}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Render All-in-One Comparison Table
 */
function renderComparisonTable() {
  const container = document.getElementById('comparisonTableContainer');
  if (!container) return;

  const p = BROCHURE_DATA.packages;
  const altLen = selectedCableLength === 10 ? 15 : 10;

  container.innerHTML = `
    <div class="section-title-wrap" style="margin-top: 10px;">
      <h3 class="section-title">ตารางเปรียบเทียบทั้ง 4 แพ็คเกจ — ระยะสาย ${selectedCableLength} เมตร (Package Comparison Matrix)</h3>
    </div>
    <div class="comparison-table-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th class="col-feature">หัวข้อการเปรียบเทียบ</th>
            ${p.map(pkg => `
              <th>
                <div style="font-size: 15px; font-weight: 800; color: var(--primary-900);">${pkg.sheetName}</div>
                <div style="font-size: 12px; color: var(--text-muted); font-weight: normal;">${pkg.circuitNumber} / ${pkg.phaseType}</div>
              </th>
            `).join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-feature">💰 ราคา (${selectedCableLength} ม.) / เงื่อนไข</td>
            ${p.map(pkg => {
              const curPrice = getPackagePrice(pkg, selectedCableLength);
              const altPrice = getPackagePrice(pkg, altLen);
              return `
              <td style="font-weight: 800; font-size: 16px; color: var(--primary-800);">
                ฿${curPrice.toLocaleString()} บาท
                <div style="font-size: 11.5px; font-weight: normal; color: var(--text-muted);">${pkg.billingType === 'customer' ? '(ลูกค้าชำระหน้างาน)' : '(วางบิลบริษัท)'}</div>
                <div style="font-size: 11px; font-weight: 600; color: var(--primary-700); margin-top: 2px;">แบบ ${altLen} ม.: ฿${altPrice.toLocaleString()}</div>
              </td>
            `;
            }).join('')}
          </tr>
          <tr>
            <td class="col-feature">📦 ตู้คอนซูมเมอร์ยูนิต</td>
            ${p.map(pkg => `<td><strong>${pkg.equipment[0].name}</strong><br><span style="font-size: 12px; color: var(--text-muted);">${pkg.equipment[0].model}</span></td>`).join('')}
          </tr>
          <tr>
            <td class="col-feature">⚡ เซอร์กิตเบรกเกอร์ MCB</td>
            ${p.map(pkg => `<td><strong>${pkg.equipment[1].name}</strong><br><span style="font-size: 12px; color: var(--text-muted);">${pkg.equipment[1].model}</span></td>`).join('')}
          </tr>
          <tr>
            <td class="col-feature">🛡️ อุปกรณ์ตัดไฟรั่ว RCCB</td>
            ${p.map(pkg => `<td><strong>${pkg.equipment[2].name}</strong><br><span style="font-size: 12px; color: var(--text-muted);">${pkg.equipment[2].model}</span></td>`).join('')}
          </tr>
          <tr>
            <td class="col-feature">🔌 ขนาดสายไฟ THW (${selectedCableLength} ม.)</td>
            ${p.map(pkg => `<td><strong>${pkg.equipment[3].name}</strong><br><span style="font-size: 12px; color: var(--text-muted);">${formatLengthText(pkg.specSummary.wireSize, selectedCableLength)}</span></td>`).join('')}
          </tr>
          <tr>
            <td class="col-feature">📐 ขนาดท่อร้อยสายไฟ (${selectedCableLength} ม.)</td>
            ${p.map(pkg => `<td><strong>${pkg.equipment[4].name}</strong><br><span style="font-size: 12px; color: var(--text-muted);">${formatLengthText(pkg.specSummary.conduitSize, selectedCableLength)}</span></td>`).join('')}
          </tr>
          <tr>
            <td class="col-feature">➕ ค่าสายไฟส่วนเกิน</td>
            ${p.map(pkg => `<td><strong style="color: var(--primary-700);">${pkg.extraItems[0].price} บาท/ม.</strong></td>`).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

/**
 * Setup Navigation Tabs
 */
function setupNavigationTabs() {
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.target;
      switchTab(target);
    });
  });
}

function switchTab(targetId) {
  currentActiveTab = targetId;

  // Update tabs UI
  document.querySelectorAll('.nav-tab').forEach(t => {
    if (t.dataset.target === targetId) {
      t.classList.add('active');
    } else {
      t.classList.remove('active');
    }
  });

  const overviewSec = document.getElementById('overviewSection');
  const compTableWrap = document.getElementById('comparisonTableContainer');
  const historySec = document.getElementById('historySection');
  const calcSec = document.getElementById('calculatorSection');
  const detailContainers = document.querySelectorAll('.detail-view-container');

  if (targetId === 'overview') {
    if (overviewSec) overviewSec.style.display = 'grid';
    if (compTableWrap) compTableWrap.style.display = 'block';
    if (historySec) historySec.style.display = 'none';
    if (calcSec) calcSec.style.display = 'block';
    detailContainers.forEach(el => el.classList.remove('active'));
  } else if (targetId === 'history') {
    if (overviewSec) overviewSec.style.display = 'none';
    if (compTableWrap) compTableWrap.style.display = 'none';
    if (historySec) historySec.style.display = 'block';
    if (calcSec) calcSec.style.display = 'none';
    detailContainers.forEach(el => el.classList.remove('active'));
    refreshHistoryData();
  } else {
    if (overviewSec) overviewSec.style.display = 'none';
    if (compTableWrap) compTableWrap.style.display = 'none';
    if (historySec) historySec.style.display = 'none';
    if (calcSec) calcSec.style.display = 'block';
    detailContainers.forEach(el => {
      if (el.id === `view_${targetId}`) {
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    });

    // Update Estimator package selector
    const calcSelect = document.getElementById('calcPackageSelect');
    if (calcSelect) {
      calcSelect.value = targetId;
      calculateEstimate();
    }
  }

  // Scroll smoothly
  window.scrollTo({
    top: 280,
    behavior: 'smooth'
  });
}

/**
 * Setup Cost Estimator
 */
function updateCalculatorPackageOptions() {
  const select = document.getElementById('calcPackageSelect');
  if (!select) return;

  const prevValue = select.value || BROCHURE_DATA.packages[0].id;
  select.innerHTML = BROCHURE_DATA.packages.map(pkg => {
    const price = getPackagePrice(pkg, selectedCableLength);
    return `<option value="${pkg.id}">${pkg.sheetName} (${pkg.circuitNumber} / ${pkg.phaseType} • ${selectedCableLength} ม.) — ฿${price.toLocaleString()}</option>`;
  }).join('');
  select.value = prevValue;
}

function setupCostEstimator() {
  const select = document.getElementById('calcPackageSelect');
  const extraMeters = document.getElementById('calcExtraMeters');
  const groundRod = document.getElementById('calcGroundRod');
  const emergencySocket = document.getElementById('calcEmergencySocket');

  updateCalculatorPackageOptions();

  const inputs = [select, extraMeters, groundRod, emergencySocket];
  inputs.forEach(input => {
    if (input) {
      input.addEventListener('input', calculateEstimate);
      input.addEventListener('change', calculateEstimate);
    }
  });

  calculateEstimate();
}

function calculateEstimate() {
  const select = document.getElementById('calcPackageSelect');
  const extraMetersInput = document.getElementById('calcExtraMeters');
  const groundRodSelect = document.getElementById('calcGroundRod');
  const emergencySocketCheck = document.getElementById('calcEmergencySocket');

  if (!select) return;

  const pkgId = select.value;
  const pkg = BROCHURE_DATA.packages.find(p => p.id === pkgId) || BROCHURE_DATA.packages[0];

  const basePrice = getPackagePrice(pkg, selectedCableLength);
  const extraMeterCount = Math.max(0, parseFloat(extraMetersInput?.value || 0));

  const cableRate = pkg.extraItems[0] ? pkg.extraItems[0].price : 230;
  const extraCableCost = extraMeterCount * cableRate;

  let groundCost = 0;
  if (groundRodSelect?.value === '2.4') {
    groundCost = 1080;
  } else if (groundRodSelect?.value === '3.0') {
    groundCost = 1300;
  }

  let socketCost = 0;
  if (emergencySocketCheck?.checked) {
    socketCost = 1500;
  }

  const total = basePrice + extraCableCost + groundCost + socketCost;

  // Render Breakdown
  const breakdownEl = document.getElementById('calcBreakdown');
  if (breakdownEl) {
    breakdownEl.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 6px; font-size: 13.5px;">
        <div style="display: flex; justify-content: space-between;">
          <span>1. ค่าแพ็คเกจมาตรฐาน (${pkg.sheetName} • ระยะสาย ${selectedCableLength} ม.):</span>
          <strong>฿${basePrice.toLocaleString()} บาท</strong>
        </div>
        ${extraMeterCount > 0 ? `
          <div style="display: flex; justify-content: space-between; color: #bae6fd;">
            <span>2. สายไฟส่วนเกิน ${extraMeterCount} ม. (@ ${cableRate} บ./ม.):</span>
            <strong>+฿${extraCableCost.toLocaleString()} บาท</strong>
          </div>
        ` : ''}
        ${groundCost > 0 ? `
          <div style="display: flex; justify-content: space-between; color: #bae6fd;">
            <span>3. แท่งกราวด์ 5/8 นิ้ว (${groundRodSelect.value} ม.):</span>
            <strong>+฿${groundCost.toLocaleString()} บาท</strong>
          </div>
        ` : ''}
        ${socketCost > 0 ? `
          <div style="display: flex; justify-content: space-between; color: #bae6fd;">
            <span>4. ปลั๊กฉุกเฉินพร้อม RCBO (ไม่เกิน 3 ม.):</span>
            <strong>+฿${socketCost.toLocaleString()} บาท</strong>
          </div>
        ` : ''}
      </div>
    `;
  }

  const totalEl = document.getElementById('calcTotalDisplay');
  if (totalEl) {
    totalEl.innerText = `฿${total.toLocaleString()} บาท`;
  }

  return {
    pkg,
    cableLength: selectedCableLength,
    basePrice,
    extraMeterCount,
    cableRate,
    extraCableCost,
    groundRodType: groundRodSelect?.value || 'none',
    groundCost,
    hasEmergencySocket: !!emergencySocketCheck?.checked,
    socketCost,
    total
  };
}

/**
 * Handle Save Estimate to Cloud
 */
async function handleSaveEstimate() {
  const calcData = calculateEstimate();
  const custName = document.getElementById('custName')?.value.trim();
  const custPhone = document.getElementById('custPhone')?.value.trim();
  const custAddress = document.getElementById('custAddress')?.value.trim();
  const custNotes = document.getElementById('custNotes')?.value.trim();

  if (!custName) {
    showToast('กรุณากรอกชื่อลูกค้า / โครงการ เพื่อบันทึก', 'warning');
    document.getElementById('custName')?.focus();
    return;
  }

  const saveBtn = document.getElementById('saveEstimateBtn');
  if (saveBtn) saveBtn.innerText = '⏳ กำลังบันทึก...';

  const record = {
    id: editingEstimateId || undefined,
    customer_name: custName,
    customer_phone: custPhone,
    customer_address: custAddress,
    package_id: calcData.pkg.id,
    package_name: `${calcData.pkg.sheetName} (${calcData.cableLength} ม.)`,
    base_price: calcData.basePrice,
    extra_meters: calcData.extraMeterCount,
    cable_rate: calcData.cableRate,
    extra_cable_cost: calcData.extraCableCost,
    ground_rod_type: calcData.groundRodType,
    ground_rod_cost: calcData.groundCost,
    has_emergency_socket: calcData.hasEmergencySocket,
    emergency_socket_cost: calcData.socketCost,
    notes: custNotes,
    total_price: calcData.total,
    status: 'รอดำเนินการ',
    device_name: navigator.userAgent.includes('Mobile') ? 'Mobile' : 'Desktop'
  };

  const result = await window.cloudSync.saveEstimate(record);

  if (saveBtn) saveBtn.innerText = '💾 บันทึกใบเสนอราคา (Sync Cloud)';

  if (result.success) {
    showToast(result.mode === 'cloud' ? '✅ บันทึกและซิงค์ขึ้น Cloud สำเร็จ!' : '✅ บันทึกลงเครื่องเรียบร้อย (ออฟไลน์)', 'success');
    editingEstimateId = null;
    refreshHistoryData();
  } else {
    showToast('❌ ไม่สามารถบันทึกได้: ' + (result.message || ''), 'warning');
  }
}

/**
 * Refresh Saved Estimates History Data
 */
async function refreshHistoryData(showNotification = true) {
  if (!window.cloudSync) return;

  const result = await window.cloudSync.fetchEstimates();
  if (result.success) {
    currentEstimatesList = result.data || [];
    renderEstimatesGrid(currentEstimatesList);

    const badge = document.getElementById('historyTabBadge');
    if (badge) {
      badge.innerText = `Cloud Sync (${currentEstimatesList.length})`;
    }
  }
}

function renderEstimatesGrid(list) {
  const container = document.getElementById('estimatesGrid');
  if (!container) return;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-history-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">📂</div>
        <div style="font-size: 16px; font-weight: 700; color: var(--primary-900); margin-bottom: 6px;">ยังไม่มีรายการประเมินราคาที่บันทึกไว้</div>
        <p>สร้างใบประเมินราคาจากเครื่องคำนวณด้านล่าง แล้วกด "บันทึกใบเสนอราคา" ข้อมูลจะมาปรากฏที่นี่ทันที</p>
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(item => {
    const dateStr = item.created_at ? new Date(item.created_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
    return `
      <div class="estimate-card" id="card_${item.id}">
        <div class="estimate-card-header">
          <div>
            <div class="estimate-customer-name">👤 ${item.customer_name}</div>
            <div class="estimate-date">📅 ${dateStr}</div>
          </div>
          <span class="estimate-pkg-tag">${item.package_name || item.package_id}</span>
        </div>

        <div class="estimate-details-list">
          ${item.customer_phone ? `<div>📞 <strong>เบอร์:</strong> ${item.customer_phone}</div>` : ''}
          ${item.customer_address ? `<div>📍 <strong>สถานที่:</strong> ${item.customer_address}</div>` : ''}
          <div>⚡ <strong>สายเกิน:</strong> ${item.extra_meters || 0} ม. (${item.extra_cable_cost ? item.extra_cable_cost.toLocaleString() : 0} บ.)</div>
          ${item.ground_rod_cost > 0 ? `<div>🛡️ <strong>แท่งกราวด์:</strong> ${item.ground_rod_type} ม. (+${item.ground_rod_cost.toLocaleString()} บ.)</div>` : ''}
          ${item.has_emergency_socket ? `<div>🔌 <strong>ปลั๊กฉุกเฉิน RCBO:</strong> +1,500 บ.</div>` : ''}
          ${item.notes ? `<div>📝 <strong>หมายเหตุ:</strong> ${item.notes}</div>` : ''}
        </div>

        <div class="estimate-price-row">
          <div>
            <span style="font-size: 11px; color: var(--text-muted); display: block;">สถานะงาน:</span>
            <select class="status-select" onchange="handleStatusChange('${item.id}', this.value)">
              <option value="รอดำเนินการ" ${item.status === 'รอดำเนินการ' ? 'selected' : ''}>⏳ รอดำเนินการ</option>
              <option value="นัดหมายแล้ว" ${item.status === 'นัดหมายแล้ว' ? 'selected' : ''}>📅 นัดหมายแล้ว</option>
              <option value="สำรวจแล้ว" ${item.status === 'สำรวจแล้ว' ? 'selected' : ''}>🔍 สำรวจแล้ว</option>
              <option value="ติดตั้งสำเร็จ" ${item.status === 'ติดตั้งสำเร็จ' ? 'selected' : ''}>✅ ติดตั้งสำเร็จ</option>
              <option value="ยกเลิก" ${item.status === 'ยกเลิก' ? 'selected' : ''}>❌ ยกเลิก</option>
            </select>
          </div>
          <div style="text-align: right;">
            <span style="font-size: 11px; color: var(--text-muted); display: block;">ยอดรวม:</span>
            <div class="estimate-total-val">฿${(item.total_price || 0).toLocaleString()}</div>
          </div>
        </div>

        <div class="estimate-actions">
          <button class="btn btn-primary btn-sm" onclick="loadEstimateToForm('${item.id}')">
            ✏️ แก้ไข / โหลดเข้าฟอร์ม
          </button>
          <button class="btn btn-outline-white btn-sm" style="color: var(--primary-700); border-color: var(--border-light);" onclick="previewSavedQuotation('${item.id}')">
            📄 ดูใบเสนอราคา
          </button>
          <button class="btn btn-sm" style="color: var(--accent-red); margin-left: auto;" onclick="deleteEstimateRecord('${item.id}')">
            🗑️ ลบ
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function filterHistoryEstimates() {
  const query = (document.getElementById('historySearchInput')?.value || '').toLowerCase();
  const filtered = currentEstimatesList.filter(item => {
    return (item.customer_name || '').toLowerCase().includes(query) ||
           (item.customer_phone || '').toLowerCase().includes(query) ||
           (item.customer_address || '').toLowerCase().includes(query) ||
           (item.package_name || '').toLowerCase().includes(query);
  });
  renderEstimatesGrid(filtered);
}

async function handleStatusChange(id, newStatus) {
  if (window.cloudSync) {
    await window.cloudSync.updateStatus(id, newStatus);
    showToast(`✅ อัปเดตสถานะเป็น "${newStatus}" เรียบร้อย`, 'success');
  }
}

async function deleteEstimateRecord(id) {
  if (confirm('คุณต้องการลบรายการประเมินราคานี้ใช่หรือไม่?')) {
    if (window.cloudSync) {
      await window.cloudSync.deleteEstimate(id);
      showToast('🗑️ ลบรายการเรียบร้อยแล้ว', 'info');
      refreshHistoryData();
    }
  }
}

function extractLengthFromPackageName(pkgName, fallback = selectedCableLength) {
  const match = String(pkgName || '').match(/\b(10|15)\s*(?:ม\.|เมตร)/);
  return match ? Number(match[1]) : fallback;
}

function loadEstimateToForm(id) {
  const item = currentEstimatesList.find(x => x.id === id);
  if (!item) return;

  editingEstimateId = item.id;
  document.getElementById('custName').value = item.customer_name || '';
  document.getElementById('custPhone').value = item.customer_phone || '';
  document.getElementById('custAddress').value = item.customer_address || '';
  document.getElementById('custNotes').value = item.notes || '';

  const restoredLen = extractLengthFromPackageName(item.package_name, selectedCableLength);
  if (restoredLen !== selectedCableLength) {
    setCableLength(restoredLen);
  }

  const pkgSelect = document.getElementById('calcPackageSelect');
  if (pkgSelect && item.package_id) {
    pkgSelect.value = item.package_id;
  }

  document.getElementById('calcExtraMeters').value = item.extra_meters || 0;
  document.getElementById('calcGroundRod').value = item.ground_rod_type || 'none';
  document.getElementById('calcEmergencySocket').checked = !!item.has_emergency_socket;

  calculateEstimate();

  // Scroll to calculator
  document.getElementById('calculatorSection')?.scrollIntoView({ behavior: 'smooth' });
  showToast('📥 โหลดข้อมูลเข้าฟอร์มเรียบร้อยแล้ว', 'info');
}

function resetEstimatorForm() {
  editingEstimateId = null;
  document.getElementById('custName').value = '';
  document.getElementById('custPhone').value = '';
  document.getElementById('custAddress').value = '';
  document.getElementById('custNotes').value = '';
  document.getElementById('calcExtraMeters').value = '0';
  document.getElementById('calcGroundRod').value = 'none';
  document.getElementById('calcEmergencySocket').checked = false;
  calculateEstimate();
  showToast('🔄 รีเซ็ตฟอร์มเรียบร้อย', 'info');
}

/**
 * Quotation Modal & Preview
 */
function handlePreviewQuotation() {
  const calcData = calculateEstimate();
  const custName = document.getElementById('custName')?.value.trim() || 'ลูกค้าทั่วไป';
  const custPhone = document.getElementById('custPhone')?.value.trim() || '-';
  const custAddress = document.getElementById('custAddress')?.value.trim() || '-';
  const custNotes = document.getElementById('custNotes')?.value.trim() || '-';

  const item = {
    customer_name: custName,
    customer_phone: custPhone,
    customer_address: custAddress,
    notes: custNotes,
    package_name: `${calcData.pkg.sheetName} (${calcData.cableLength} ม.)`,
    package_id: calcData.pkg.id,
    cable_length: calcData.cableLength,
    base_price: calcData.basePrice,
    extra_meters: calcData.extraMeterCount,
    cable_rate: calcData.cableRate,
    extra_cable_cost: calcData.extraCableCost,
    ground_rod_type: calcData.groundRodType,
    ground_rod_cost: calcData.groundCost,
    has_emergency_socket: calcData.hasEmergencySocket,
    emergency_socket_cost: calcData.socketCost,
    total_price: calcData.total,
    created_at: new Date().toISOString()
  };

  renderQuotationModal(item);
}

function previewSavedQuotation(id) {
  const item = currentEstimatesList.find(x => x.id === id);
  if (item) {
    renderQuotationModal(item);
  }
}

function renderQuotationModal(item) {
  const modal = document.getElementById('quotationModal');
  const printArea = document.getElementById('quotationPrintArea');
  if (!modal || !printArea) return;

  const pkg = BROCHURE_DATA.packages.find(p => p.id === item.package_id) || BROCHURE_DATA.packages[0];
  const cableLen = item.cable_length || extractLengthFromPackageName(item.package_name, selectedCableLength);
  const dateStr = item.created_at ? new Date(item.created_at).toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' }) : new Date().toLocaleDateString('th-TH');

  printArea.innerHTML = `
    <div class="quote-header-grid">
      <div>
        <div style="font-size: 22px; font-weight: 800; color: var(--primary-900);">ใบเสนอราคา / ใบประเมินราคา</div>
        <div style="font-size: 13px; color: var(--text-muted);">ABB EV CHARGER INSTALLATION QUOTATION</div>
      </div>
      <div style="text-align: right;">
        <div style="font-weight: 700; color: var(--primary-800);">วันที่: ${dateStr}</div>
        <div style="font-size: 12px; color: var(--text-muted);">เลขที่อ้างอิง: QT-${(item.id || 'NEW').substring(0, 8).toUpperCase()}</div>
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; background: #f8fafc; padding: 14px; border-radius: 8px; border: 1px solid var(--border-light); font-size: 13.5px;">
      <div>
        <div><strong>ชื่อลูกค้า:</strong> ${item.customer_name}</div>
        <div><strong>เบอร์โทร:</strong> ${item.customer_phone || '-'}</div>
      </div>
      <div>
        <div><strong>สถานที่ติดตั้ง:</strong> ${item.customer_address || '-'}</div>
        <div><strong>แพ็คเกจ:</strong> ${item.package_name || `${pkg.sheetName} (${cableLen} ม.)`} (${pkg.phaseType})</div>
      </div>
    </div>

    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13.5px;">
      <thead>
        <tr style="background: #f0f7ff; border-bottom: 2px solid var(--border-blue);">
          <th style="padding: 10px; text-align: left; width: 40px;">ลำดับ</th>
          <th style="padding: 10px; text-align: left;">รายการอุปกรณ์และงานติดตั้ง</th>
          <th style="padding: 10px; text-align: right; width: 100px;">จำนวน</th>
          <th style="padding: 10px; text-align: right; width: 140px;">จำนวนเงิน (บาท)</th>
        </tr>
      </thead>
      <tbody>
        <tr style="border-bottom: 1px solid var(--border-light);">
          <td style="padding: 10px;">1</td>
          <td style="padding: 10px;">
            <strong>แพ็คเกจติดตั้งมาตรฐาน: ${item.package_name || `${pkg.sheetName} (${cableLen} ม.)`}</strong><br>
            <span style="font-size: 12px; color: var(--text-muted);">${pkg.equipment.map(e => e.name).join(', ')} (สาย THW และท่อ ${cableLen} ม.)</span>
          </td>
          <td style="padding: 10px; text-align: right;">1 ชุด</td>
          <td style="padding: 10px; text-align: right; font-weight: 700;">฿${(item.base_price || getPackagePrice(pkg, cableLen)).toLocaleString()}</td>
        </tr>
        ${item.extra_meters > 0 ? `
          <tr style="border-bottom: 1px solid var(--border-light);">
            <td style="padding: 10px;">2</td>
            <td style="padding: 10px;">
              <strong>สายไฟและท่อร้อยสายส่วนเกินแพ็คเกจ</strong><br>
              <span style="font-size: 12px; color: var(--text-muted);">อัตรา ${item.cable_rate || pkg.extraItems[0].price} บาท/เมตร</span>
            </td>
            <td style="padding: 10px; text-align: right;">${item.extra_meters} เมตร</td>
            <td style="padding: 10px; text-align: right; font-weight: 700;">฿${(item.extra_cable_cost || 0).toLocaleString()}</td>
          </tr>
        ` : ''}
        ${item.ground_rod_cost > 0 ? `
          <tr style="border-bottom: 1px solid var(--border-light);">
            <td style="padding: 10px;">3</td>
            <td style="padding: 10px;">
              <strong>แท่งกราวด์มาตรฐาน 5/8 นิ้ว ยาว ${item.ground_rod_type} เมตร</strong><br>
              <span style="font-size: 12px; color: var(--text-muted);">พร้อมงานตอกและต่อสายกราวด์</span>
            </td>
            <td style="padding: 10px; text-align: right;">1 จุด</td>
            <td style="padding: 10px; text-align: right; font-weight: 700;">฿${(item.ground_rod_cost || 0).toLocaleString()}</td>
          </tr>
        ` : ''}
        ${item.has_emergency_socket ? `
          <tr style="border-bottom: 1px solid var(--border-light);">
            <td style="padding: 10px;">4</td>
            <td style="padding: 10px;">
              <strong>ปลั๊กสำหรับใช้งานฉุกเฉินพร้อมอุปกรณ์ RCBO</strong><br>
              <span style="font-size: 12px; color: var(--text-muted);">ระยะเดินสายไม่เกิน 3 เมตร</span>
            </td>
            <td style="padding: 10px; text-align: right;">1 จุด</td>
            <td style="padding: 10px; text-align: right; font-weight: 700;">฿1,500</td>
          </tr>
        ` : ''}
      </tbody>
      <tfoot>
        <tr style="background: #f8fafc; border-top: 2px solid var(--primary-700);">
          <td colspan="3" style="padding: 12px; text-align: right; font-weight: 800; font-size: 15px;">ยอดรวมสุทธิ (Total Amount):</td>
          <td style="padding: 12px; text-align: right; font-weight: 800; font-size: 20px; color: var(--primary-800);">฿${(item.total_price || 0).toLocaleString()} บาท</td>
        </tr>
      </tfoot>
    </table>

    ${item.notes ? `<div style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 16px;"><strong>หมายเหตุ:</strong> ${item.notes}</div>` : ''}

    <div style="font-size: 11.5px; color: var(--text-light); line-height: 1.5; border-top: 1px dashed var(--border-light); padding-top: 10px;">
      * เอกสารนี้สร้างจากระบบประเมินราคาอัตโนมัติ อุปกรณ์ทุกชิ้นได้รับมาตรฐาน IEC และ มอก. รับประกันคุณภาพตามเงื่อนไขบริษัท
    </div>
  `;

  modal.classList.add('active');
}

function closeQuotationModal() {
  document.getElementById('quotationModal')?.classList.remove('active');
}

function printQuotationSheet() {
  window.print();
}

/**
 * Supabase Settings Modal
 */
function openCloudSettingsModal() {
  const modal = document.getElementById('cloudSettingsModal');
  const config = window.cloudSync ? window.cloudSync.getConfig() : { url: '', key: '' };

  const urlInput = document.getElementById('supabaseUrlInput');
  const keyInput = document.getElementById('supabaseKeyInput');

  if (urlInput) urlInput.value = config.url || '';
  if (keyInput) keyInput.value = config.key || '';

  if (modal) modal.classList.add('active');
}

function closeCloudSettingsModal() {
  document.getElementById('cloudSettingsModal')?.classList.remove('active');
}

async function testSupabaseConnection() {
  const url = document.getElementById('supabaseUrlInput')?.value.trim();
  const key = document.getElementById('supabaseKeyInput')?.value.trim();

  if (!url || !key) {
    showToast('กรุณากรอกทั้ง Supabase URL และ Anon Key', 'warning');
    return;
  }

  showToast('🔍 กำลังทดสอบการเชื่อมต่อ...', 'info');
  const result = await window.cloudSync.testConnection(url, key);

  if (result.success) {
    showToast('✅ ' + result.message, 'success');
  } else {
    showToast('❌ เชื่อมต่อไม่สำเร็จ: ' + result.message, 'warning');
  }
}

function saveSupabaseSettings() {
  const url = document.getElementById('supabaseUrlInput')?.value.trim();
  const key = document.getElementById('supabaseKeyInput')?.value.trim();

  if (!url || !key) {
    showToast('กรุณากรอกทั้ง Supabase URL และ Anon Key', 'warning');
    return;
  }

  const success = window.cloudSync.saveConfig(url, key);
  closeCloudSettingsModal();
  updateSyncStatusUI();

  if (success) {
    showToast('💾 บันทึกการตั้งค่า Cloud สำเร็จ!', 'success');
    refreshHistoryData();
  } else {
    showToast('บันทึกการตั้งค่าแล้ว', 'info');
  }
}

/**
 * Setup Image Modal Zoom
 */
function setupImageModal() {
  const modal = document.getElementById('imageModal');
  const closeBtn = document.getElementById('modalCloseBtn');

  if (closeBtn) closeBtn.addEventListener('click', closeImageModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeImageModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeImageModal();
      closeCloudSettingsModal();
      closeQuotationModal();
    }
  });
}

function openImageModal(imgSrc, title, model) {
  const modal = document.getElementById('imageModal');
  const modalImg = document.getElementById('modalImg');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');

  if (modal && modalImg) {
    modalImg.src = imgSrc;
    modalTitle.innerText = title;
    modalDesc.innerText = model;
    modal.classList.add('active');
  }
}

function closeImageModal() {
  document.getElementById('imageModal')?.classList.remove('active');
}

/**
 * Setup Print Buttons
 */
function setupPrintButtons() {
  const printAllBtn = document.getElementById('printAllBtn');
  const printCurrentBtn = document.getElementById('printCurrentBtn');

  if (printAllBtn) {
    printAllBtn.addEventListener('click', () => {
      document.querySelectorAll('.detail-view-container').forEach(el => {
        el.style.display = 'block';
      });
      window.print();
      switchTab(currentActiveTab);
    });
  }

  if (printCurrentBtn) {
    printCurrentBtn.addEventListener('click', () => {
      window.print();
    });
  }
}

/**
 * Toast Notification Helper
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${message}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function escapeHtml(text) {
  if (!text) return '';
  return text.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
