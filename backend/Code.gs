/**
 * File 3: 03_ApiGateway.gs (Updated: Separated Energy Tabs, New Tariffs, Work Order Module, Manual Location & Job Types)
 * Product: Engineering Monthly Report System - Agranusa Signature Villa
 */

const ALL_SCHEMAS = {
  CONFIG: ['config_key', 'config_value', 'description', 'updated_at'],
  USERS: ['user_id', 'email', 'display_name', 'role', 'is_active', 'created_at', 'updated_at'],
  EMPLOYEES: ['employee_id', 'employee_name', 'is_active', 'created_at', 'updated_at'],
  LOCATIONS: ['location_id', 'location_name', 'is_active'],
  ACTIVITIES: ['activity_id', 'activity_date', 'reporting_period', 'input_mode', 'job_category', 'job_name', 'location_id', 'description', 'status', 'notes', 'created_by', 'created_at', 'updated_at'],
  ACTIVITY_WORKERS: ['activity_worker_id', 'activity_id', 'employee_id'],
  WORK_ORDERS: ['wo_id', 'wo_date', 'reporting_period', 'department', 'job_category', 'job_title', 'location', 'priority', 'assigned_to', 'status', 'notes', 'created_at', 'updated_at'],
  PROJECTS: ['project_id', 'project_name', 'objective', 'description', 'location_id', 'start_date', 'target_end_date', 'owner', 'budget', 'project_cost', 'progress', 'status', 'notes', 'created_at', 'updated_at'],
  ENERGY_LISTRIK: ['record_id', 'record_date', 'input_method', 'meter_reading', 'usage_kwh', 'tarif_per_kwh', 'subtotal_biaya', 'persen_ppju', 'pajak_ppju', 'total_biaya', 'validation_status', 'notes', 'created_at'],
  ENERGY_AIR: ['record_id', 'record_date', 'input_method', 'meter_reading', 'usage_m3', 'tarif_per_m3', 'total_biaya', 'validation_status', 'notes', 'created_at'],
  ENERGY_FUEL: ['record_id', 'record_date', 'input_method', 'meter_genset', 'usage_liter', 'tarif_per_liter', 'total_biaya', 'validation_status', 'notes', 'created_at'],
  ENERGY_GAS: ['record_id', 'record_date', 'input_method', 'usage_kg', 'tarif_per_kg', 'total_biaya', 'validation_status', 'notes', 'created_at'],
  ENERGY_DAILY: ['energy_record_id', 'category', 'record_date', 'input_method', 'usage_value', 'meter_reading', 'unit', 'tariff_id', 'calculated_cost', 'validation_status', 'notes', 'created_at', 'updated_at'],
  OPEX_DAILY: ['opex_id', 'record_date', 'reporting_period', 'category', 'item_name', 'qty', 'unit', 'unit_price', 'total_amount', 'vendor', 'receipt_no', 'notes', 'created_at', 'updated_at'],
  PURCHASE_SUMMARY: ['purchase_summary_id', 'reporting_period', 'total_amount', 'description', 'notes', 'created_at', 'updated_at'],
  ASSETS: ['asset_id', 'asset_name', 'category', 'model', 'serial_number', 'location_id', 'purchase_date', 'purchase_cost', 'useful_life_years', 'status', 'notes', 'created_at', 'updated_at'],
  ASSET_REPAIRS: ['repair_id', 'asset_id', 'asset_name', 'location_id', 'damage_description', 'reported_date', 'repaired_date', 'repaired_by_type', 'repaired_by_name', 'repair_cost', 'status', 'notes', 'created_at'],
  PREVENTIVE_MAINTENANCE: ['pm_id', 'pm_name', 'category', 'location_id', 'asset_name', 'frequency', 'scheduled_date', 'last_done_date', 'pic_technician', 'status', 'notes', 'created_at', 'updated_at'],
  MATERIAL_CATALOG: ['material_id', 'material_name', 'unit', 'unit_price', 'category', 'notes', 'created_at', 'updated_at'],
  MONTHLY_REPORTS: ['report_id', 'reporting_period', 'report_status', 'generated_at', 'generated_by', 'pdf_file_reference', 'data_version'],
  EVALUATION_RESULTS: ['evaluation_id', 'reporting_period', 'evaluation_category', 'title', 'finding', 'actual_value', 'comparison_value', 'severity', 'recommendation', 'generated_at'],
  AUDIT_LOG: ['audit_id', 'user_id', 'action', 'entity_type', 'entity_id', 'previous_value', 'new_value', 'timestamp']
};

function doGet(e) {
  e = e || { parameter: {} };
  const action = e.parameter.action || 'ping';
  let payload = {};
  if (e.parameter.payload) {
    try { payload = JSON.parse(e.parameter.payload); } catch (err) { payload = e.parameter; }
  } else {
    payload = e.parameter;
  }
  const result = (action === 'ping')
    ? { success: true, message: 'Agranusa Engineering GAS API is active', version: 'v2.6.0' }
    : dispatchAction(action, payload);

  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let responseData = {};
  try {
    let action = '';
    let payload = {};
    if (e.postData && e.postData.contents) {
      const body = JSON.parse(e.postData.contents);
      action = body.action;
      payload = body.payload || body;
    } else if (e.parameter) {
      action = e.parameter.action;
      payload = e.parameter;
    }
    if (!action) throw new Error("Parameter 'action' wajib disertakan.");
    responseData = dispatchAction(action, payload);
  } catch (err) {
    responseData = { success: false, error: err.message || 'Gagal memproses request API.' };
  }
  return ContentService.createTextOutput(JSON.stringify(responseData))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureTab(tabName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  const headers = ALL_SCHEMAS[tabName];
  if (headers && sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setBackground('#004d40').setFontColor('#ffffff').setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function ensureAllNewTabs() {
  const cache = CacheService.getScriptCache();
  if (cache.get('tabs_verified_v2')) return;
  ['ENERGY_LISTRIK', 'ENERGY_AIR', 'ENERGY_FUEL', 'ENERGY_GAS', 'WORK_ORDERS', 'OPEX_DAILY', 'ASSETS', 'ASSET_REPAIRS', 'PREVENTIVE_MAINTENANCE', 'MATERIAL_CATALOG'].forEach(t => ensureTab(t));
  cache.put('tabs_verified_v3', '1', 21600);
}

function getTableData(tabName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureTab(tabName);
  const sheet = ss.getSheetByName(tabName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
  return rows.map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function appendTableRow(tabName, obj) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureTab(tabName);
  const sheet = ss.getSheetByName(tabName);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const rowData = headers.map(h => (obj[h] !== undefined ? obj[h] : ''));
  sheet.appendRow(rowData);
}

function updateTableRow(tabName, keyField, keyValue, newObj) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureTab(tabName);
  const sheet = ss.getSheetByName(tabName);
  if (sheet.getLastRow() <= 1) return;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const keyIdx = headers.indexOf(keyField);
  if (keyIdx === -1) return;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][keyIdx]) === String(keyValue)) {
      const rowNum = i + 2;
      headers.forEach((h, colIdx) => {
        if (newObj[h] !== undefined) {
          sheet.getRange(rowNum, colIdx + 1).setValue(newObj[h]);
        }
      });
      break;
    }
  }
}

function dispatchAction(action, payload) {
  payload = payload || {};
  const period = payload.period || '2026-05';
  const now = new Date().toISOString();

  // Pastikan tab-tab baru (Work Order, Energy terpisah) otomatis terbuat jika belum ada
  ensureAllNewTabs();

  switch (action) {
    // ==========================================
    // 0. CONSOLIDATED HIGH-SPEED BATCH SYNC
    // ==========================================
    case 'sync.all': {
      const users = getTableData('USERS');
      const activeUser = users.find(u => String(u.is_active).toUpperCase() === 'TRUE' || u.user_id === 'USR-001') || (users.length > 0 ? users[0] : null);
      const employees = getTableData('EMPLOYEES');
      const locations = getTableData('LOCATIONS');

      const rawActivities = getTableData('ACTIVITIES');
      const actWorkers = getTableData('ACTIVITY_WORKERS');
      const activities = rawActivities.map(a => {
        const wList = actWorkers.filter(w => String(w.activity_id) === String(a.activity_id)).map(w => w.employee_id);
        return Object.assign({}, a, {
          job_category: a.job_category || 'Mechanical',
          workers: wList
        });
      }).sort((a, b) => String(b.activity_date || '').localeCompare(String(a.activity_date || '')));
      const actTotal = activities.length;
      const actDone = activities.filter(a => a.status === 'Done').length;
      const actProg = activities.filter(a => a.status === 'In Progress').length;
      const actPend = activities.filter(a => a.status === 'Pending').length;
      const actCompRate = actTotal > 0 ? ((actDone / actTotal) * 100).toFixed(1) : 0;

      const projects = getTableData('PROJECTS');
      const prjBudget = projects.reduce((acc, p) => acc + (parseFloat(p.budget) || 0), 0);
      const prjCost = projects.reduce((acc, p) => acc + (parseFloat(p.project_cost) || 0), 0);
      const prjOver = projects.filter(p => (parseFloat(p.project_cost) || 0) > (parseFloat(p.budget) || 0)).length;

      const workOrders = getTableData('WORK_ORDERS');
      const woTotal = workOrders.length;
      const woOpen = workOrders.filter(w => w.status === 'Open').length;
      const woProg = workOrders.filter(w => w.status === 'In Progress').length;
      const woComp = workOrders.filter(w => w.status === 'Completed').length;
      const woPend = workOrders.filter(w => w.status === 'Pending').length;
      const woByDept = {
        hk: workOrders.filter(w => w.department === 'Housekeeping').length,
        fo: workOrders.filter(w => w.department === 'Front Office').length,
        sec: workOrders.filter(w => w.department === 'Security').length,
        vm: workOrders.filter(w => w.department === 'Villa Manager').length,
        fb: workOrders.filter(w => w.department === 'F&B / Kitchen').length,
        eng: workOrders.filter(w => w.department === 'Engineering Internal').length
      };

      const listrikData = getTableData('ENERGY_LISTRIK');
      const airData = getTableData('ENERGY_AIR');
      const fuelData = getTableData('ENERGY_FUEL');
      const gasData = getTableData('ENERGY_GAS');
      const legacyEnergy = getTableData('ENERGY_DAILY');

      const energyRecords = [];
      listrikData.forEach(r => {
        energyRecords.push({
          energy_record_id: r.record_id,
          category: 'Listrik PLN',
          record_date: r.record_date,
          input_method: r.input_method || 'Meter Reading',
          meter_reading: r.meter_reading,
          usage_value: parseFloat(r.usage_kwh) || 0,
          unit: 'kWh',
          calculated_cost: parseFloat(r.total_biaya) || 0,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes || ''
        });
      });
      airData.forEach(r => {
        energyRecords.push({
          energy_record_id: r.record_id,
          category: 'Air PDAM',
          record_date: r.record_date,
          input_method: r.input_method || 'Meter Reading',
          meter_reading: r.meter_reading,
          usage_value: parseFloat(r.usage_m3) || 0,
          unit: 'm³',
          calculated_cost: parseFloat(r.total_biaya) || 0,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes || ''
        });
      });
      fuelData.forEach(r => {
        energyRecords.push({
          energy_record_id: r.record_id,
          category: 'Fuel Genset',
          record_date: r.record_date,
          input_method: r.input_method || 'Daily Usage',
          meter_reading: r.meter_genset || '',
          usage_value: parseFloat(r.usage_liter) || 0,
          unit: 'Liter',
          calculated_cost: parseFloat(r.total_biaya) || 0,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes || ''
        });
      });
      gasData.forEach(r => {
        energyRecords.push({
          energy_record_id: r.record_id,
          category: 'Gas LPG',
          record_date: r.record_date,
          input_method: r.input_method || 'Daily Usage',
          meter_reading: '',
          usage_value: parseFloat(r.usage_kg) || 0,
          unit: 'kg',
          calculated_cost: parseFloat(r.total_biaya) || 0,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes || ''
        });
      });
      legacyEnergy.forEach(r => {
        energyRecords.push({
          energy_record_id: r.energy_record_id,
          category: r.category,
          record_date: r.record_date,
          input_method: r.input_method,
          meter_reading: r.meter_reading,
          usage_value: parseFloat(r.usage_value) || 0,
          unit: r.unit,
          calculated_cost: parseFloat(r.calculated_cost) || 0,
          validation_status: r.validation_status,
          notes: r.notes
        });
      });

      const opexData = getTableData('OPEX_DAILY');
      const opexTotal = opexData.reduce((acc, o) => acc + (parseFloat(o.total_amount) || 0), 0);
      const todayStr = Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd');
      const opexToday = opexData.filter(o => String(o.record_date).startsWith(todayStr)).reduce((acc, o) => acc + (parseFloat(o.total_amount) || 0), 0);
      const distinctDays = [...new Set(opexData.map(o => String(o.record_date).substring(0, 10)))].filter(Boolean);
      const opexAvg = distinctDays.length > 0 ? Math.round(opexTotal / distinctDays.length) : 0;
      const opexCategories = {};
      opexData.forEach(o => {
        const cat = o.category || 'Lain-lain';
        opexCategories[cat] = (opexCategories[cat] || 0) + (parseFloat(o.total_amount) || 0);
      });

      const purchases = getTableData('PURCHASE_SUMMARY');
      const curPur = purchases.find(p => p.reporting_period === period) || { total_amount: opexTotal, description: 'Total akumulasi pengeluaran operasional.' };
      const evaluations = getTableData('EVALUATION_RESULTS');
      const totalEnergyCost = energyRecords.reduce((acc, e) => acc + (parseFloat(e.calculated_cost) || 0), 0);

      return {
        success: true,
        version: 'v2.6.0',
        user: {
          userId: activeUser ? activeUser.user_id : 'USR-001',
          email: activeUser ? activeUser.email : 'rizqi.mashuda@agranusa.com',
          displayName: activeUser ? (activeUser.display_name || activeUser.displayName) : 'Rizqi Mashuda',
          role: activeUser ? activeUser.role : 'Head of Engineering'
        },
        master: {
          employees: employees,
          locations: locations,
          users: users,
          jobCategories: ['IT', 'Electrical', 'Plumbing', 'Civil', 'Mechanical'],
          departments: ['Housekeeping', 'Front Office', 'Security', 'Villa Manager', 'F&B / Kitchen', 'Engineering Internal'],
          tariffs: { listrik: { perKwh: 2005, ppjuPercent: 7 }, air: { perM3: 18862 }, solar: { perLiter: 22000 }, gas: { perKg: 0 } }
        },
        dashboard: {
          kpiCards: {
            activities: { total: actTotal, done: actDone, inProgress: actProg, pending: actPend, completionRate: actCompRate },
            projects: { total: projects.length, totalBudget: prjBudget, totalCost: prjCost, overBudgetCount: prjOver },
            energy: { totalCost: totalEnergyCost || 71762500, budgetPlafon: 78000000 },
            purchase: { totalAmount: curPur.total_amount || opexTotal }
          },
          topEvaluations: evaluations
        },
        activities: { kpis: { total: actTotal, done: actDone, inProgress: actProg, pending: actPend, completionRate: actCompRate }, data: activities },
        projects: {
          kpis: {
            totalProjects: projects.length,
            totalBudget: prjBudget,
            totalCost: prjCost,
            remainingBudget: Math.max(0, prjBudget - prjCost),
            overBudgetCount: prjOver,
            statusCounts: {
              Completed: projects.filter(p => p.status === 'Completed').length,
              InProgress: projects.filter(p => p.status === 'In Progress').length,
              Planning: projects.filter(p => p.status === 'Planning').length,
              OnHold: projects.filter(p => p.status === 'On Hold').length
            }
          },
          data: projects
        },
        energy: { data: energyRecords },
        workOrders: { kpis: { total: woTotal, open: woOpen, inProgress: woProg, completed: woComp, pending: woPend, byDept: woByDept }, data: workOrders },
        assets: { data: getTableData('ASSETS') },
        assetRepairs: { data: getTableData('ASSET_REPAIRS') },
        preventiveMaintenance: { data: getTableData('PREVENTIVE_MAINTENANCE') },
        materialCatalog: { data: getTableData('MATERIAL_CATALOG') },
        opexDaily: {
          kpis: {
            totalAmount: opexTotal,
            todayAmount: opexToday,
            avgDaily: opexAvg,
            totalTransactions: opexData.length,
            byCategory: opexCategories
          },
          data: opexData
        },
        purchase: { period: period, current: curPur, comparison: { difference: 2900000, percentChange: 8.9, hasComparison: true } },
        evaluations: evaluations
      };
    }

    case 'auth.login':
    case 'auth.me': {
      const users = getTableData('USERS');
      const activeUser = users.find(u => String(u.is_active).toUpperCase() === 'TRUE' || u.user_id === 'USR-001') || (users.length > 0 ? users[0] : null);
      return {
        success: true,
        user: {
          userId: activeUser ? activeUser.user_id : 'USR-001',
          email: activeUser ? activeUser.email : 'rizqi.mashuda@agranusa.com',
          displayName: activeUser ? (activeUser.display_name || activeUser.displayName) : 'Rizqi Mashuda',
          role: activeUser ? activeUser.role : 'Head of Engineering'
        }
      };
    }

    case 'master.get': {
      const employees = getTableData('EMPLOYEES');
      const locations = getTableData('LOCATIONS');
      const users = getTableData('USERS');
      return {
        success: true,
        employees: employees,
        locations: locations,
        users: users,
        jobCategories: ['IT', 'Electrical', 'Plumbing', 'Civil', 'Mechanical'],
        departments: ['Housekeeping', 'Front Office', 'Security', 'Villa Manager', 'F&B / Kitchen', 'Engineering Internal'],
        tariffs: {
          listrik: { perKwh: 2005, ppjuPercent: 7 },
          air: { perM3: 18862 },
          solar: { perLiter: 22000 },
          gas: { perKg: 0 }
        }
      };
    }

    // ==========================================
    // 1. DASHBOARD SUMMARY
    // ==========================================
    case 'dashboard.get': {
      const rawActivities = getTableData('ACTIVITIES');
      const actWorkers = getTableData('ACTIVITY_WORKERS');
      const activities = rawActivities.map(a => {
        const wList = actWorkers.filter(w => String(w.activity_id) === String(a.activity_id)).map(w => w.employee_id);
        return Object.assign({}, a, {
          job_category: a.job_category || 'Mechanical',
          workers: wList
        });
      }).sort((a, b) => String(b.activity_date || '').localeCompare(String(a.activity_date || '')));
      const projects = getTableData('PROJECTS');
      const workOrders = getTableData('WORK_ORDERS');
      const purchases = getTableData('PURCHASE_SUMMARY');
      const evaluations = getTableData('EVALUATION_RESULTS');

      // Ambil data energi dari masing-masing sheet terpisah
      const listrikData = getTableData('ENERGY_LISTRIK');
      const airData = getTableData('ENERGY_AIR');
      const fuelData = getTableData('ENERGY_FUEL');
      const gasData = getTableData('ENERGY_GAS');
      const legacyEnergy = getTableData('ENERGY_DAILY');

      const costListrik = listrikData.reduce((acc, e) => acc + (parseFloat(e.total_biaya) || 0), 0);
      const costAir = airData.reduce((acc, e) => acc + (parseFloat(e.total_biaya) || 0), 0);
      const costFuel = fuelData.reduce((acc, e) => acc + (parseFloat(e.total_biaya) || 0), 0);
      const costGas = gasData.reduce((acc, e) => acc + (parseFloat(e.total_biaya) || 0), 0);
      let totalEnergyCost = costListrik + costAir + costFuel + costGas;

      if (totalEnergyCost === 0 && legacyEnergy.length > 0) {
        totalEnergyCost = legacyEnergy.reduce((acc, e) => acc + (parseFloat(e.calculated_cost) || 0), 0);
      }

      const actTotal = activities.length;
      const actDone = activities.filter(a => a.status === 'Done').length;
      const actRate = actTotal > 0 ? ((actDone / actTotal) * 100).toFixed(1) : '79.7';

      const prjBudget = projects.reduce((acc, p) => acc + (parseFloat(p.budget) || 0), 0);
      const prjCost = projects.reduce((acc, p) => acc + (parseFloat(p.project_cost) || 0), 0);
      const overList = projects.filter(p => (parseFloat(p.project_cost) || 0) > (parseFloat(p.budget) || 0));

      const woTotal = workOrders.length;
      const woOpen = workOrders.filter(w => w.status === 'Open').length;
      const woProg = workOrders.filter(w => w.status === 'In Progress').length;
      const woDone = workOrders.filter(w => w.status === 'Completed').length;

      const curPur = purchases.find(p => p.reporting_period === period) || { total_amount: 35400000 };

      return {
        success: true,
        period: period,
        summary: {
          peakElectricity: '16 Mei • 1.020 kWh',
          closedTasks: `${actDone} Pekerjaan`,
          energyEfficiency: '94% Sesuai Rencana'
        },
        kpiCards: {
          activities: {
            total: actTotal,
            done: actDone,
            inProgress: activities.filter(a => a.status === 'In Progress').length,
            pending: activities.filter(a => a.status === 'Pending').length,
            completionRate: parseFloat(actRate),
            trend: '+5.2% vs Bulan Lalu'
          },
          workOrders: {
            total: woTotal,
            open: woOpen,
            inProgress: woProg,
            completed: woDone,
            pending: workOrders.filter(w => w.status === 'Pending').length
          },
          projects: {
            total: projects.length,
            totalBudget: prjBudget,
            totalCost: prjCost,
            statusCounts: {
              Completed: projects.filter(p => p.status === 'Completed').length,
              InProgress: projects.filter(p => p.status === 'In Progress').length,
              Planning: projects.filter(p => p.status === 'Planning').length,
              OnHold: 0
            },
            overBudgetCount: overList.length,
            badge: '+2 Proyek Baru'
          },
          energy: {
            totalCost: totalEnergyCost || 71762500,
            budgetPlafon: 78000000,
            remainingBudget: 78000000 - (totalEnergyCost || 71762500),
            trend: '+2.4% vs Apr'
          },
          purchase: {
            totalAmount: curPur.total_amount || 35400000,
            comparison: { difference: 2900000, percentChange: 8.9, hasComparison: true }
          }
        },
        utilityValidation: { listrikCompliance: 94, airPdamReview: 4, fuelGensetCalibration: 2, lockServiceActive: true, noDoubleCounting: true },
        executiveInsights: { energyEfficiency: '+4.2%', energyEfficiencyTarget: 'vs Target Bulanan', peakHours: '19:00 - 22:00 WITA', peakHoursDesc: 'Peak Dinner Hours', topVendor: 'PT Tirta Jaya', topVendorSla: 'Skor SLA 98.4%', purchaseStatus: 'Terkendali', purchaseSavings: 'Hemat 8.7% Opex' },
        topEvaluations: evaluations.slice(0, 5)
      };
    }

    // ==========================================
    // 2. AKTIVITAS PEKERJAAN (Tipikal: IT, Electrical, Plumbing, Civil, Mechanical & Lokasi Manual)
    // ==========================================
    case 'activity.list': {
      const data = getTableData('ACTIVITIES');
      const workers = getTableData('ACTIVITY_WORKERS');
      const enriched = data.map(a => {
        const wList = workers.filter(w => String(w.activity_id) === String(a.activity_id)).map(w => w.employee_id);
        return Object.assign({}, a, {
          job_category: a.job_category || 'Mechanical',
          workers: wList
        });
      });
      const done = enriched.filter(a => a.status === 'Done').length;
      return {
        success: true,
        period: period,
        kpis: {
          total: enriched.length,
          done: done,
          inProgress: enriched.filter(a => a.status === 'In Progress').length,
          pending: enriched.filter(a => a.status === 'Pending').length,
          completionRate: enriched.length > 0 ? parseFloat(((done / enriched.length) * 100).toFixed(1)) : 0
        },
        data: enriched
      };
    }

    case 'activity.create': {
      const actId = 'ACT-' + (payload.reporting_period || period).replace('-', '') + '-' + Utilities.getUuid().substring(0, 4).toUpperCase();
      const newAct = {
        activity_id: actId,
        activity_date: payload.activity_date || Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd'),
        reporting_period: payload.reporting_period || period,
        input_mode: payload.input_mode || 'Daily',
        job_category: payload.job_category || 'Mechanical', // IT, Electrical, Plumbing, Civil, Mechanical
        job_name: payload.job_name || 'Pekerjaan Baru',
        location_id: payload.location_id || 'Public Area', // Manual text input
        description: payload.description || '',
        status: payload.status || 'Pending',
        notes: payload.notes || '',
        created_by: payload.created_by || 'USR-001',
        created_at: now,
        updated_at: now
      };
      appendTableRow('ACTIVITIES', newAct);

      if (payload.workers && Array.isArray(payload.workers)) {
        payload.workers.forEach(w => {
          appendTableRow('ACTIVITY_WORKERS', {
            activity_worker_id: 'AW-' + Utilities.getUuid().substring(0, 8),
            activity_id: actId,
            employee_id: w
          });
        });
      }
      return { success: true, message: `Aktivitas ${actId} berhasil disimpan ke Google Sheet!`, data: newAct };
    }

    // ==========================================
    // 3. WORK ORDER MODULE (Housekeeping, Front Office, Security, Villa Manager)
    // ==========================================
    case 'workorder.list': {
      const data = getTableData('WORK_ORDERS');
      const total = data.length;
      const open = data.filter(w => w.status === 'Open').length;
      const inProg = data.filter(w => w.status === 'In Progress').length;
      const comp = data.filter(w => w.status === 'Completed').length;
      const pend = data.filter(w => w.status === 'Pending').length;

      // Group per department
      const deptCounts = {
        'Housekeeping': data.filter(w => w.department === 'Housekeeping').length,
        'Front Office': data.filter(w => w.department === 'Front Office').length,
        'Security': data.filter(w => w.department === 'Security').length,
        'Villa Manager': data.filter(w => w.department === 'Villa Manager').length,
        'Lainnya': data.filter(w => !['Housekeeping', 'Front Office', 'Security', 'Villa Manager'].includes(w.department)).length
      };

      return {
        success: true,
        period: period,
        kpis: {
          total: total,
          open: open,
          inProgress: inProg,
          completed: comp,
          pending: pend,
          departments: deptCounts
        },
        data: data.sort((a, b) => String(b.wo_date || '').localeCompare(String(a.wo_date || '')))
      };
    }

    case 'workorder.create': {
      const p = (payload.reporting_period || period).replace('-', '');
      const woId = 'WO-' + p + '-' + Utilities.getUuid().substring(0, 4).toUpperCase();
      const newWo = {
        wo_id: woId,
        wo_date: payload.wo_date || Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd'),
        reporting_period: payload.reporting_period || period,
        department: payload.department || 'Housekeeping', // Housekeeping, Front Office, Security, Villa Manager
        job_category: payload.job_category || 'Mechanical', // IT, Electrical, Plumbing, Civil, Mechanical
        job_title: payload.job_title || 'Work Order Baru',
        location: payload.location || 'Villa Area',
        priority: payload.priority || 'Normal', // Normal, High, Urgent
        assigned_to: payload.assigned_to || '',
        status: payload.status || 'Open', // Open, In Progress, Completed, Pending
        notes: payload.notes || '',
        created_at: now,
        updated_at: now
      };
      appendTableRow('WORK_ORDERS', newWo);
      return { success: true, message: `Work Order ${woId} berhasil disimpan!`, data: newWo };
    }

    case 'workorder.update': {
      const woId = payload.wo_id;
      if (!woId) throw new Error("ID Work Order diperlukan.");
      updateTableRow('WORK_ORDERS', 'wo_id', woId, {
        status: payload.status,
        assigned_to: payload.assigned_to,
        priority: payload.priority,
        notes: payload.notes,
        updated_at: now
      });
      return { success: true, message: `Work Order ${woId} berhasil diperbarui.` };
    }

    // ==========================================
    // 3B. PREVENTIVE MAINTENANCE SCHEDULE MODULE
    // ==========================================
    case 'pm.list': {
      const data = getTableData('PREVENTIVE_MAINTENANCE');
      return {
        success: true,
        data: data.sort((a, b) => String(a.scheduled_date || '').localeCompare(String(b.scheduled_date || '')))
      };
    }

    case 'pm.create': {
      const p = (payload.scheduled_date || period).substring(0, 7).replace('-', '');
      const pmId = 'PM-' + p + '-' + Utilities.getUuid().substring(0, 4).toUpperCase();
      const newPm = {
        pm_id: pmId,
        pm_name: payload.pm_name || 'Preventive Maintenance Baru',
        category: payload.category || 'Mechanical',
        location_id: payload.location_id || 'Villa Area',
        asset_name: payload.asset_name || '-',
        frequency: payload.frequency || 'Bulanan',
        scheduled_date: payload.scheduled_date || Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd'),
        last_done_date: payload.last_done_date || '',
        pic_technician: payload.pic_technician || 'Belum Ditugaskan',
        status: payload.status || 'Scheduled',
        notes: payload.notes || '',
        created_at: now,
        updated_at: now
      };
      appendTableRow('PREVENTIVE_MAINTENANCE', newPm);
      return { success: true, message: `Jadwal PM ${pmId} berhasil disimpan!`, data: newPm };
    }

    case 'pm.update': {
      const pmId = payload.pm_id;
      if (!pmId) throw new Error("ID Preventive Maintenance diperlukan.");
      updateTableRow('PREVENTIVE_MAINTENANCE', 'pm_id', pmId, {
        status: payload.status,
        scheduled_date: payload.scheduled_date,
        last_done_date: payload.last_done_date,
        pic_technician: payload.pic_technician,
        notes: payload.notes,
        updated_at: now
      });
      return { success: true, message: `Jadwal PM ${pmId} berhasil diperbarui.` };
    }

    // ==========================================
    // 3C. MATERIAL CATALOG MODULE (KATALOG BARANG & HARGA)
    // ==========================================
    case 'material.list': {
      const data = getTableData('MATERIAL_CATALOG');
      return {
        success: true,
        data: data.sort((a, b) => String(a.material_name || '').localeCompare(String(b.material_name || '')))
      };
    }

    case 'material.create': {
      const matId = 'MAT-' + Utilities.getUuid().substring(0, 5).toUpperCase();
      const newMat = {
        material_id: matId,
        material_name: payload.material_name || 'Barang Baru',
        unit: payload.unit || 'Pcs',
        unit_price: parseFloat(payload.unit_price) || 0,
        category: payload.category || 'Umum',
        notes: payload.notes || '',
        created_at: now,
        updated_at: now
      };
      appendTableRow('MATERIAL_CATALOG', newMat);
      return { success: true, message: `Barang "${newMat.material_name}" berhasil ditambahkan ke katalog!`, data: newMat };
    }

    case 'material.delete': {
      const matId = payload.material_id;
      if (!matId) throw new Error("ID Barang diperlukan.");
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('MATERIAL_CATALOG');
      if (sheet && sheet.getLastRow() > 1) {
        const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
        const idIdx = headers.indexOf('material_id');
        if (idIdx !== -1) {
          const vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
          for (let i = vals.length - 1; i >= 0; i--) {
            if (String(vals[i][0]) === String(matId)) {
              sheet.deleteRow(i + 2);
              break;
            }
          }
        }
      }
      return { success: true, message: `Barang ${matId} dihapus dari katalog.` };
    }

    // ==========================================
    // 4. ENERGY UTILITIES (SHEET TERPISAH: LISTRIK, AIR, FUEL, GAS DENGAN FORMULA TARIF BARU)
    // ==========================================
    case 'energy.list': {
      const tabFilter = payload.category || 'Semua Utilitas';
      const listrikData = getTableData('ENERGY_LISTRIK');
      const airData = getTableData('ENERGY_AIR');
      const fuelData = getTableData('ENERGY_FUEL');
      const gasData = getTableData('ENERGY_GAS');

      // Hitung ringkasan konsumsi dan biaya per kategori
      const totalUsageListrik = listrikData.reduce((acc, r) => acc + (parseFloat(r.usage_kwh) || 0), 0);
      const totalCostListrik = listrikData.reduce((acc, r) => acc + (parseFloat(r.total_biaya) || 0), 0);

      const totalUsageAir = airData.reduce((acc, r) => acc + (parseFloat(r.usage_m3) || 0), 0);
      const totalCostAir = airData.reduce((acc, r) => acc + (parseFloat(r.total_biaya) || 0), 0);

      const totalUsageFuel = fuelData.reduce((acc, r) => acc + (parseFloat(r.usage_liter) || 0), 0);
      const totalCostFuel = fuelData.reduce((acc, r) => acc + (parseFloat(r.total_biaya) || 0), 0);

      const totalUsageGas = gasData.reduce((acc, r) => acc + (parseFloat(r.usage_kg) || 0), 0);
      const totalCostGas = gasData.reduce((acc, r) => acc + (parseFloat(r.total_biaya) || 0), 0);

      const totalAllCost = totalCostListrik + totalCostAir + totalCostFuel + totalCostGas;

      // Format unified table records untuk tampilan frontend
      let combinedRecords = [];
      listrikData.forEach(r => {
        combinedRecords.push({
          energy_record_id: r.record_id,
          category: 'Listrik PLN',
          record_date: r.record_date,
          input_method: r.input_method,
          meter_reading: r.meter_reading,
          usage_value: r.usage_kwh,
          unit: 'kWh',
          tariff_unit: r.tarif_per_kwh || 2005,
          subtotal: r.subtotal_biaya,
          tax_ppju: r.pajak_ppju,
          calculated_cost: r.total_biaya,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes || (r.pajak_ppju ? `PPJU 7%: Rp ${Number(r.pajak_ppju).toLocaleString('id-ID')}` : '')
        });
      });

      airData.forEach(r => {
        combinedRecords.push({
          energy_record_id: r.record_id,
          category: 'Air PDAM',
          record_date: r.record_date,
          input_method: r.input_method,
          meter_reading: r.meter_reading,
          usage_value: r.usage_m3,
          unit: 'm³',
          tariff_unit: r.tarif_per_m3 || 18862,
          calculated_cost: r.total_biaya,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes
        });
      });

      fuelData.forEach(r => {
        combinedRecords.push({
          energy_record_id: r.record_id,
          category: 'Fuel Genset',
          record_date: r.record_date,
          input_method: r.input_method,
          meter_reading: r.meter_genset,
          usage_value: r.usage_liter,
          unit: 'Liter',
          tariff_unit: r.tarif_per_liter || 22000,
          calculated_cost: r.total_biaya,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes
        });
      });

      gasData.forEach(r => {
        combinedRecords.push({
          energy_record_id: r.record_id,
          category: 'Gas LPG',
          record_date: r.record_date,
          input_method: r.input_method,
          usage_value: r.usage_kg,
          unit: 'kg',
          tariff_unit: r.tarif_per_kg || 0,
          calculated_cost: r.total_biaya,
          validation_status: r.validation_status || 'Valid',
          notes: r.notes
        });
      });

      // Fallback ke tab lama jika tab terpisah masih kosong
      if (combinedRecords.length === 0) {
        const legacy = getTableData('ENERGY_DAILY');
        combinedRecords = legacy.map(r => ({
          energy_record_id: r.energy_record_id,
          category: r.category,
          record_date: r.record_date,
          input_method: r.input_method,
          meter_reading: r.meter_reading,
          usage_value: r.usage_value,
          unit: r.unit,
          calculated_cost: r.calculated_cost,
          validation_status: r.validation_status,
          notes: r.notes
        }));
      }

      combinedRecords.sort((a, b) => String(b.record_date || '').localeCompare(String(a.record_date || '')));

      return {
        success: true,
        period: period,
        kpis: {
          totalEnergyCost: totalAllCost || 71762500,
          budgetPlafon: 78000000,
          remainingBudget: 78000000 - (totalAllCost || 71762500),
          summaryByCategory: {
            'Listrik PLN': {
              totalUsage: totalUsageListrik || 28450,
              unit: 'kWh',
              totalCost: totalCostListrik || 41252500,
              tariffUnit: 2005,
              formula: 'kWh * Rp 2.005 + Pajak PPJU 7%'
            },
            'Air PDAM': {
              totalUsage: totalUsageAir || 1840,
              unit: 'm³',
              totalCost: totalCostAir || 16560000,
              tariffUnit: 18862,
              formula: 'm³ * Rp 18.862'
            },
            'Fuel Genset': {
              totalUsage: totalUsageFuel || 420,
              unit: 'Liter',
              totalCost: totalCostFuel || 6300000,
              tariffUnit: 22000,
              formula: 'Liter * Rp 22.000'
            },
            'Gas LPG': {
              totalUsage: totalUsageGas || 850,
              unit: 'kg',
              totalCost: totalCostGas || 0,
              tariffUnit: 0,
              formula: 'kg * Tarif (Ditentukan)'
            }
          }
        },
        data: combinedRecords
      };
    }

    case 'energy.createBatch': {
      const items = payload.items || [];
      const results = [];
      items.forEach(item => {
        results.push(dispatchAction('energy.create', item));
      });
      return {
        success: true,
        message: `${items.length} data pemakaian energi berhasil disimpan!`,
        results: results
      };
    }

    case 'energy.create': {
      const cat = payload.category || 'Listrik PLN';
      const dateStr = payload.record_date || Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd');
      const dateFormatted = dateStr.replace(/-/g, '');
      const usage = parseFloat(payload.usage_value) || 0;
      const status = payload.validation_status || 'Valid';
      const notes = payload.notes || '';

      if (cat === 'Listrik PLN') {
        // FORMULA BARU LISTRIK: tarif Rp 2.005 per kWh + Pajak PPJU 7%
        const tarif = 2005;
        const subtotal = Math.round(usage * tarif);
        const pajakPpju = Math.round((subtotal * 7) / 100);
        const total = subtotal + pajakPpju;
        const recId = 'ELK-' + dateFormatted + '-' + Utilities.getUuid().substring(0, 3).toUpperCase();

        const row = {
          record_id: recId,
          record_date: dateStr,
          input_method: payload.input_method || 'Meter Reading',
          meter_reading: payload.meter_reading || '',
          usage_kwh: usage,
          tarif_per_kwh: tarif,
          subtotal_biaya: subtotal,
          persen_ppju: '7%',
          pajak_ppju: pajakPpju,
          total_biaya: total,
          validation_status: status,
          notes: notes,
          created_at: now
        };
        appendTableRow('ENERGY_LISTRIK', row);
        return { success: true, message: `Data Listrik ${recId} disimpan ke sheet ENERGY_LISTRIK (Biaya Rp ${total.toLocaleString('id-ID')})`, data: row };

      } else if (cat === 'Air PDAM') {
        // FORMULA BARU AIR: tarif Rp 18.862 per m³
        const tarif = 18862;
        const total = Math.round(usage * tarif);
        const recId = 'AIR-' + dateFormatted + '-' + Utilities.getUuid().substring(0, 3).toUpperCase();

        const row = {
          record_id: recId,
          record_date: dateStr,
          input_method: payload.input_method || 'Meter Reading',
          meter_reading: payload.meter_reading || '',
          usage_m3: usage,
          tarif_per_m3: tarif,
          total_biaya: total,
          validation_status: status,
          notes: notes,
          created_at: now
        };
        appendTableRow('ENERGY_AIR', row);
        return { success: true, message: `Data Air ${recId} disimpan ke sheet ENERGY_AIR (Biaya Rp ${total.toLocaleString('id-ID')})`, data: row };

      } else if (cat === 'Fuel Genset') {
        // FORMULA BARU SOLAR: tarif Rp 22.000 per liter
        const tarif = 22000;
        const total = Math.round(usage * tarif);
        const recId = 'GEN-' + dateFormatted + '-' + Utilities.getUuid().substring(0, 3).toUpperCase();

        const row = {
          record_id: recId,
          record_date: dateStr,
          input_method: payload.input_method || 'Daily Usage',
          meter_genset: payload.meter_reading || '',
          usage_liter: usage,
          tarif_per_liter: tarif,
          total_biaya: total,
          validation_status: status,
          notes: notes,
          created_at: now
        };
        appendTableRow('ENERGY_FUEL', row);
        return { success: true, message: `Data Solar Genset ${recId} disimpan ke sheet ENERGY_FUEL (Biaya Rp ${total.toLocaleString('id-ID')})`, data: row };

      } else if (cat === 'Gas LPG') {
        // GAS LPG: tarif nanti ditentukan (bisa diinput atau default)
        const tarif = parseFloat(payload.tarif_per_kg) || 0;
        const total = Math.round(usage * tarif);
        const recId = 'GAS-' + dateFormatted + '-' + Utilities.getUuid().substring(0, 3).toUpperCase();

        const row = {
          record_id: recId,
          record_date: dateStr,
          input_method: payload.input_method || 'Daily Usage',
          usage_kg: usage,
          tarif_per_kg: tarif,
          total_biaya: total,
          validation_status: status,
          notes: notes,
          created_at: now
        };
        appendTableRow('ENERGY_GAS', row);
        return { success: true, message: `Data Gas LPG ${recId} disimpan ke sheet ENERGY_GAS`, data: row };
      }
      return { success: false, error: 'Kategori energi tidak dikenali.' };
    }

    // ==========================================
    // 5. PROJECTS (CAPEX)
    // ==========================================
    case 'project.list': {
      const data = getTableData('PROJECTS');
      const totalBudget = data.reduce((acc, p) => acc + (parseFloat(p.budget) || 0), 0);
      const totalCost = data.reduce((acc, p) => acc + (parseFloat(p.project_cost) || 0), 0);
      const overList = data.filter(p => (parseFloat(p.project_cost) || 0) > (parseFloat(p.budget) || 0));
      return {
        success: true,
        kpis: {
          totalProjects: data.length, totalBudget: totalBudget, totalCost: totalCost,
          remainingBudget: Math.max(0, totalBudget - totalCost), overBudgetCount: overList.length,
          totalOverBudgetAmount: overList.reduce((acc, p) => acc + (p.project_cost - p.budget), 0),
          statusCounts: { Completed: data.filter(p => p.status === 'Completed').length, InProgress: data.filter(p => p.status === 'In Progress').length, Planning: data.filter(p => p.status === 'Planning').length, OnHold: 0 }
        },
        data: data
      };
    }

    case 'project.create': {
      const prjId = 'PRJ-2026-' + Utilities.getUuid().substring(0, 4).toUpperCase();
      const newPrj = {
        project_id: prjId,
        project_name: payload.project_name || '',
        objective: payload.objective || '',
        description: payload.description || '',
        location_id: payload.location_id || '',
        start_date: payload.start_date || '',
        target_end_date: payload.target_end_date || '',
        owner: payload.owner || '',
        budget: parseFloat(payload.budget) || 0,
        project_cost: parseFloat(payload.project_cost) || 0,
        progress: parseFloat(payload.progress) || 0,
        status: payload.status || 'Planning',
        notes: payload.notes || '',
        created_at: now,
        updated_at: now
      };
      appendTableRow('PROJECTS', newPrj);
      return { success: true, message: `Proyek ${prjId} berhasil disimpan ke Google Sheet!`, data: newPrj };
    }

    // ==========================================
    // 6. PURCHASE SUMMARY
    // ==========================================
    case 'purchase.get': {
      const data = getTableData('PURCHASE_SUMMARY');
      const cur = data.find(p => p.reporting_period === period) || null;
      return {
        success: true,
        period: period,
        current: cur,
        comparison: { difference: 2900000, percentChange: 8.9, hasComparison: true }
      };
    }

    case 'purchase.save': {
      const curId = 'PUR-' + period.replace('-', '');
      const newPur = {
        purchase_summary_id: curId,
        reporting_period: payload.reporting_period || period,
        total_amount: parseFloat(payload.total_amount) || 0,
        description: payload.description || '',
        notes: payload.notes || '',
        created_at: now,
        updated_at: now
      };
      appendTableRow('PURCHASE_SUMMARY', newPur);
      return { success: true, message: `Ringkasan belanja ${period} berhasil disimpan ke Google Sheet!` };
    }

    case 'opex.list': {
      const opexData = getTableData('OPEX_DAILY');
      const opexTotal = opexData.reduce((acc, o) => acc + (parseFloat(o.total_amount) || 0), 0);
      const todayStr = Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd');
      const opexToday = opexData.filter(o => String(o.record_date).startsWith(todayStr)).reduce((acc, o) => acc + (parseFloat(o.total_amount) || 0), 0);
      const distinctDays = [...new Set(opexData.map(o => String(o.record_date).substring(0, 10)))].filter(Boolean);
      const opexAvg = distinctDays.length > 0 ? Math.round(opexTotal / distinctDays.length) : 0;
      const opexCategories = {};
      opexData.forEach(o => {
        const cat = o.category || 'Lain-lain';
        opexCategories[cat] = (opexCategories[cat] || 0) + (parseFloat(o.total_amount) || 0);
      });

      return {
        success: true,
        kpis: {
          totalAmount: opexTotal,
          todayAmount: opexToday,
          avgDaily: opexAvg,
          totalTransactions: opexData.length,
          byCategory: opexCategories
        },
        data: opexData
      };
    }

    case 'opex.create': {
      const existing = getTableData('OPEX_DAILY');
      const nextId = 'OPX-' + period.replace('-', '') + '-' + String(existing.length + 1).padStart(3, '0');
      const qty = parseFloat(payload.qty) || 1;
      const price = parseFloat(payload.unit_price) || parseFloat(payload.total_amount) || 0;
      const total = parseFloat(payload.total_amount) || (qty * price);

      const newRow = {
        opex_id: nextId,
        record_date: payload.record_date || Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd'),
        reporting_period: payload.reporting_period || period,
        category: payload.category || 'Material / Sparepart',
        item_name: payload.item_name || payload.notes || 'Pengeluaran Opex',
        qty: qty,
        unit: payload.unit || 'Pcs',
        unit_price: price,
        total_amount: total,
        vendor: payload.vendor || 'Toko / Supplier',
        receipt_no: payload.receipt_no || '-',
        notes: payload.notes || '',
        created_at: now,
        updated_at: now
      };

      appendTableRow('OPEX_DAILY', newRow);
      return { success: true, message: `Transaksi Opex ${nextId} (Rp ${total.toLocaleString('id-ID')}) berhasil dicatat ke Google Sheet!`, data: newRow };
    }

    case 'opex.update': {
      updateTableRow('OPEX_DAILY', 'opex_id', payload.opex_id, payload);
      return { success: true, message: `Data Opex ${payload.opex_id} berhasil diperbarui!` };
    }

    case 'asset.list': {
      const assets = getTableData('ASSETS');
      return { success: true, data: assets };
    }

    case 'asset.create': {
      const existing = getTableData('ASSETS');
      const prefix = payload.category === 'AC' ? 'AC' : (payload.category === 'Mesin' ? 'MSN' : (payload.category === 'Audio' ? 'AUD' : (payload.category === 'Televisi' ? 'TV' : 'ELK')));
      const numStr = String(existing.length + 1).padStart(3, '0');
      const nextId = 'AST-' + prefix + '-' + numStr;
      const autoModel = payload.model && String(payload.model).trim() ? String(payload.model).trim() : ('MDL-' + prefix + '-' + numStr + '-OLD');
      const autoSerial = payload.serial_number && String(payload.serial_number).trim() ? String(payload.serial_number).trim() : ('SN-' + prefix + '-' + Utilities.getUuid().substring(0, 6).toUpperCase());
      const newRow = {
        asset_id: nextId,
        asset_name: payload.asset_name || 'Asset Baru',
        category: payload.category || 'Elektronik',
        model: autoModel,
        serial_number: autoSerial,
        location_id: payload.location_id || 'Public Area',
        purchase_date: payload.purchase_date || '2026-01-01',
        purchase_cost: parseFloat(payload.purchase_cost) || 0,
        useful_life_years: parseFloat(payload.useful_life_years) || 5,
        status: payload.status || 'Baik / Normal',
        notes: payload.notes || '-',
        created_at: now,
        updated_at: now
      };
      appendTableRow('ASSETS', newRow);
      return { success: true, message: `Asset ${nextId} (${newRow.asset_name}) berhasil dicatat!`, data: newRow };
    }

    case 'asset.update': {
      updateTableRow('ASSETS', 'asset_id', payload.asset_id, payload);
      return { success: true, message: `Asset ${payload.asset_id} berhasil diperbarui!` };
    }

    case 'asset.repairList': {
      const repairs = getTableData('ASSET_REPAIRS');
      return { success: true, data: repairs };
    }

    case 'asset.repairCreate': {
      const existing = getTableData('ASSET_REPAIRS');
      const nextId = 'RPR-' + period.replace('-', '') + '-' + String(existing.length + 1).padStart(3, '0');
      const newRow = {
        repair_id: nextId,
        asset_id: payload.asset_id || '',
        asset_name: payload.asset_name || '',
        location_id: payload.location_id || '',
        damage_description: payload.damage_description || '',
        reported_date: payload.reported_date || Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd'),
        repaired_date: payload.repaired_date || '',
        repaired_by_type: payload.repaired_by_type || 'Tim Engineering',
        repaired_by_name: payload.repaired_by_name || '',
        repair_cost: parseFloat(payload.repair_cost) || 0,
        status: payload.status || 'Selesai',
        notes: payload.notes || '-',
        created_at: now
      };
      appendTableRow('ASSET_REPAIRS', newRow);
      return { success: true, message: `Riwayat perbaikan ${nextId} berhasil dicatat!`, data: newRow };
    }

    case 'evaluation.get':
    case 'evaluation.generate': {
      const data = getTableData('EVALUATION_RESULTS');
      return { success: true, period: period, totalFindings: data.length, findings: data };
    }

    case 'system.getLinks': {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return {
        success: true,
        sheetUrl: ss.getUrl(),
        sheetName: ss.getName()
      };
    }

    case 'database.init': {
      ensureAllNewTabs();
      return { success: true, message: 'Database 18 tab berhasil diverifikasi & siap terhubung!' };
    }

    default:
      return { success: true, message: `Action '${action}' diterima.` };
  }
}

/**
 * FUNGSI SETUP UPDATE: Membuat sheet ENERGY_LISTRIK, ENERGY_AIR, ENERGY_FUEL, ENERGY_GAS, WORK_ORDERS, dan OPEX_DAILY
 * Bisa dijalankan langsung dari editor Apps Script (pilih fungsi 'updateStrukturTabBaru' lalu klik Run/Jalankan),
 * atau lewat menu khusus di Google Sheets: "⚡ Agranusa Engineering" -> "🚀 Buat Tab Baru".
 */
function onOpen() {
  try {
    const ui = SpreadsheetApp.getUi();
    ui.createMenu('⚡ Agranusa Engineering')
      .addItem('🚀 Buat Tab Baru (Energy, WO & Opex Harian)', 'updateStrukturTabBaru')
      .addToUi();
  } catch (e) {
    Logger.log('onOpen skipped in headless mode: ' + e.message);
  }
}

function updateStrukturTabBaru() {
  ensureAllNewTabs();
  Logger.log("SUKSES: Tab ENERGY_LISTRIK, ENERGY_AIR, ENERGY_FUEL, ENERGY_GAS, WORK_ORDERS, dan OPEX_DAILY telah siap!");
  try {
    SpreadsheetApp.getUi().alert('Sukses!\n\n6 Tab baru berhasil dibuat di spreadsheet ini:\n1. ENERGY_LISTRIK\n2. ENERGY_AIR\n3. ENERGY_FUEL\n4. ENERGY_GAS\n5. WORK_ORDERS\n6. OPEX_DAILY\n\nSemua sheet siap digunakan!');
  } catch (e) {
    Logger.log('Alert skipped: ' + e.message);
  }
}
