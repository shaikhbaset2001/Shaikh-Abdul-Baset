/**
 * ============================================================================
 * LifeOS Personal & Business Command Center — Google Apps Script Bridge (Code.gs)
 * Copyright (c) 2026 Shaikh Abdul Baset. All Rights Reserved.
 * Proprietary & Confidential: Unauthorized copying, modification, deployment,
 * or distribution of this script is strictly prohibited without written permission.
 * ============================================================================
 *
 * SETUP INSTRUCTIONS:
 * 1. Open your Google Sheet -> Extensions -> Apps Script, paste this entire file into Code.gs, and save.
 * 2. Select the function `setupSystem` in the toolbar and click Run.
 * 3. Approve permissions (Google Sheets + Google Drive).
 * 4. Open Execution Log to copy your APPS_SCRIPT_SECRET (if first-time setup).
 * 5. Click Deploy -> New deployment (or Manage deployments -> Edit -> New version) -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. Configure APPS_SCRIPT_URL, APPS_SCRIPT_SECRET, and ADMIN_PASSWORD in server environment variables.
 *
 * NOTE: Re-running `setupSystem()` is idempotent — it safely adds new tabs/columns
 * without overwriting your existing data or custom settings.
 */

var SCHEMA_VERSION = '2.3.0';
var ROOT_FOLDER_NAME = 'LifeOS_Master_Storage';
var SECRET_PROP_KEY = 'APPS_SCRIPT_SECRET';
var LEGACY_SECRET_PROP_KEY = 'LIFEOS_SECRET_TOKEN';

// ----------------------------------------------------------------------------
// Tab Definitions (Columns & Structural Setup — Zero Dummy Data)
// ----------------------------------------------------------------------------
var SYSTEM_TABS = {
  _System_Config: ['key', 'value', 'updated_at'],
  _Security_Audit_Log: [
    'id',
    'timestamp',
    'event_type',
    'actor',
    'ip_address',
    'target',
    'status',
    'details',
  ],
  _Sidebar_Groups: [
    'id',
    'slug',
    'name_bn',
    'name_en',
    'sort_order',
    'created_at',
  ],
  _Workspaces: [
    'id',
    'slug',
    'name_bn',
    'name_en',
    'category',
    'sheet_tab',
    'drive_folder_id',
    'icon',
    'status',
    'sort_order',
    'created_at',
  ],
  _Schema_Registry: [
    'id',
    'workspace_id',
    'field_key',
    'label_bn',
    'label_en',
    'field_type',
    'options_json',
    'required',
    'sort_order',
    'visible',
    'created_at',
  ],
  Discipline_Habits: [
    'id',
    'title_bn',
    'title_en',
    'domain_id',
    'frequency',
    'target_per_week',
    'active',
    'created_at',
  ],
  Discipline_Habit_Logs: [
    'id',
    'habit_id',
    'log_date',
    'completed',
    'note',
    'updated_at',
  ],
  Routine_Blocks: [
    'id',
    'block_date',
    'start_time',
    'end_time',
    'title',
    'domain_id',
    'priority',
    'status',
    'notes',
    'created_at',
  ],
  Reviews_Journal: [
    'id',
    'period_type',
    'period_label',
    'highlights',
    'lessons',
    'improvements',
    'mood_score',
    'created_at',
    'updated_at',
  ],
  Goals_Milestones: [
    'id',
    'title',
    'domain_id',
    'target_date',
    'progress_percent',
    'status',
    'milestones_json',
    'notes',
    'created_at',
    'updated_at',
  ],
  Finance_Accounts: [
    'id',
    'name',
    'account_type',
    'workspace_id',
    'currency',
    'opening_balance',
    'notes',
    'status',
    'created_at',
  ],
  Finance_Ledger: [
    'id',
    'tx_date',
    'tx_type',
    'account_id',
    'to_account_id',
    'workspace_id',
    'category',
    'amount',
    'currency',
    'exchange_rate',
    'description',
    'receipt_url',
    'created_at',
  ],
  Finance_Budgets: [
    'id',
    'month_key',
    'workspace_id',
    'category',
    'limit_amount',
    'currency',
    'notes',
    'created_at',
  ],
  Finance_Portfolio: [
    'id',
    'asset_class',
    'name',
    'workspace_id',
    'currency',
    'principal_amount',
    'current_value',
    'interest_or_return_pct',
    'due_date',
    'status',
    'notes',
    'updated_at',
  ],
  Media_Index: [
    'id',
    'file_name',
    'mime_type',
    'size_bytes',
    'drive_file_id',
    'drive_url',
    'preview_url',
    'workspace_id',
    'tags',
    'is_public',
    'uploaded_at',
  ],
  Public_Profile: ['key', 'value', 'updated_at'],
  Public_Projects: [
    'id',
    'title',
    'role_or_tag',
    'description',
    'url',
    'status',
    'sort_order',
    'visible',
    'created_at',
    'updated_at',
  ],
  Public_Experience: [
    'id',
    'entry_type',
    'title',
    'organization',
    'location',
    'start_date',
    'end_date',
    'summary',
    'sort_order',
    'visible',
    'created_at',
    'updated_at',
  ],
  Writings: [
    'id',
    'slug',
    'title',
    'subtitle',
    'category',
    'tags',
    'content_md',
    'cover_url',
    'status',
    'published_at',
    'updated_at',
  ],
  Social_Drafts: [
    'id',
    'platform',
    'workspace_id',
    'title',
    'caption',
    'media_url',
    'scheduled_at',
    'status',
    'external_post_id',
    'created_at',
    'updated_at',
  ],
  Plan_Nodes: [
    'id',
    'workspace_id',
    'parent_id',
    'title',
    'node_type',
    'status',
    'priority',
    'due_date',
    'progress_pct',
    'rich_content',
    'mentions_json',
    'sort_order',
    'is_public',
    'google_task_id',
    'google_event_id',
    'created_at',
    'updated_at',
  ],
  Knowledge_Notes: [
    'id',
    'workspace_id',
    'title',
    'category',
    'tags',
    'content',
    'mentions_json',
    'pinned',
    'is_public',
    'created_at',
    'updated_at',
  ],
  Contacts_Directory: [
    'id',
    'google_resource_name',
    'full_name',
    'email',
    'phone',
    'organization',
    'role',
    'photo_url',
    'notes',
    'source',
    'updated_at',
  ],
};

// ----------------------------------------------------------------------------
// 1. One-Click Auto-Provisioner (Run from Apps Script Editor)
// ----------------------------------------------------------------------------
function setupSystem() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script from inside a Google Spreadsheet (Extensions -> Apps Script).');
  }

  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty(SECRET_PROP_KEY) || props.getProperty(LEGACY_SECRET_PROP_KEY);
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  }
  props.setProperty(SECRET_PROP_KEY, secret);
  if (props.getProperty(LEGACY_SECRET_PROP_KEY)) {
    props.deleteProperty(LEGACY_SECRET_PROP_KEY);
  }

  // Provision Drive Folder Structure (Clean Engine Folders Only)
  var rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), ROOT_FOLDER_NAME);
  var workspacesFolder = getOrCreateFolder_(rootFolder, 'Workspaces');
  var lifeDomainsFolder = getOrCreateFolder_(rootFolder, 'Life_Domains');
  var businessesFolder = getOrCreateFolder_(rootFolder, 'Businesses');
  var receiptsFolder = getOrCreateFolder_(rootFolder, 'Finance_Receipts');
  var publicFolder = getOrCreateFolder_(rootFolder, 'Public_Media');

  try {
    publicFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    Logger.log('Notice: Could not set public sharing automatically: ' + err.message);
  }

  // Provision all Core System Tabs & Headers (Zero hardcoded domains)
  var tabNames = Object.keys(SYSTEM_TABS);
  for (var i = 0; i < tabNames.length; i++) {
    var tabName = tabNames[i];
    ensureSheetWithHeaders_(ss, tabName, SYSTEM_TABS[tabName]);
  }

  // Remove default empty "Sheet1" if safe
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  var nowIso = new Date().toISOString();
  var cfgSheet = ss.getSheetByName('_System_Config');

  upsertKeyValues_(cfgSheet, {
    schema_version: SCHEMA_VERSION,
    root_folder_id: rootFolder.getId(),
    root_folder_url: rootFolder.getUrl(),
    workspaces_folder_id: workspacesFolder.getId(),
    life_domains_folder_id: lifeDomainsFolder.getId(),
    businesses_folder_id: businessesFolder.getId(),
    receipts_folder_id: receiptsFolder.getId(),
    public_folder_id: publicFolder.getId(),
    setup_completed_at: nowIso,
  });

  ensureConfigDefaults_(cfgSheet, {
    app_title_bn: 'LifeOS কমান্ড',
    app_title_en: 'LifeOS Command',
    default_lang: 'bn',
    default_currency: 'BDT',
    usd_to_bdt_rate: '120',
    inactivity_timeout_mins: '15',
    session_epoch: '1',
  });

  // Seed ONLY structural sidebar group containers (zero default domains)
  var groupSheet = ss.getSheetByName('_Sidebar_Groups');
  if (groupSheet && groupSheet.getLastRow() <= 1) {
    var defaultGroups = [
      ['grp_life', 'life', 'লাইফ ডোমেইনসমূহ', 'Life Domains', 1, nowIso],
      ['grp_business', 'business', 'বিজনেস ও প্রজেক্ট', 'Businesses & Projects', 2, nowIso],
    ];
    groupSheet.getRange(2, 1, defaultGroups.length, defaultGroups[0].length).setValues(defaultGroups);
  }

  Logger.log('====================================================');
  Logger.log('LifeOS Setup Completed Successfully! (v' + SCHEMA_VERSION + ')');
  Logger.log('Spreadsheet: ' + ss.getName() + ' (' + ss.getUrl() + ')');
  Logger.log('Drive Root Folder: ' + rootFolder.getUrl());
  Logger.log('APPS_SCRIPT_SECRET: ' + secret);
  Logger.log('====================================================');

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    rootFolderUrl: rootFolder.getUrl(),
    schemaVersion: SCHEMA_VERSION,
  };
}

// ----------------------------------------------------------------------------
// 2. HTTP Entry Points (doGet & doPost)
// ----------------------------------------------------------------------------
function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'LifeOS Google Apps Script Bridge',
    schemaVersion: SCHEMA_VERSION,
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var req = JSON.parse(rawBody);
    var action = req.action || '';
    var payload = req.payload || {};

    if (!verifySecret_(req.secret)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: Invalid Apps Script secret.' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    switch (action) {
      case 'ping':
        return jsonResponse_({
          ok: true,
          spreadsheetName: ss.getName(),
          sheetCount: ss.getSheets().length,
          schemaVersion: SCHEMA_VERSION,
        });

      case 'bootstrap':
        return jsonResponse_(handleBootstrap_(ss));

      case 'getPublicBundle':
        return jsonResponse_(handleGetPublicBundle_(ss));

      case 'getSecurityState':
        return jsonResponse_(handleGetSecurityState_(ss));

      case 'appendAuditLog':
        return jsonResponse_(handleAppendAuditLog_(ss, payload));

      case 'upsertRow':
        return jsonResponse_(handleUpsertRow_(ss, payload));

      case 'deleteRow':
        return jsonResponse_(handleDeleteRow_(ss, payload));

      case 'bulkDeleteRows':
        return jsonResponse_(handleBulkDeleteRows_(ss, payload));

      case 'bulkUpdateRows':
        return jsonResponse_(handleBulkUpdateRows_(ss, payload));

      case 'createWorkspace':
        return jsonResponse_(handleCreateWorkspace_(ss, payload));

      case 'updateWorkspace':
        return jsonResponse_(handleUpdateWorkspace_(ss, payload));

      case 'deleteWorkspace':
        return jsonResponse_(handleDeleteWorkspace_(ss, payload));

      case 'restoreWorkspace':
        return jsonResponse_(handleRestoreWorkspace_(ss, payload));

      case 'auditStorage':
        return jsonResponse_(handleAuditStorage_(ss));

      case 'cleanupDriveFolders':
        return jsonResponse_(handleCleanupDriveFolders_(ss, payload));

      case 'saveSchemaField':
        return jsonResponse_(handleSaveSchemaField_(ss, payload));

      case 'deleteSchemaField':
        return jsonResponse_(handleDeleteSchemaField_(ss, payload));

      case 'uploadMedia':
        return jsonResponse_(handleUploadMedia_(ss, payload));

      case 'updateMedia':
        return jsonResponse_(handleUpdateMedia_(ss, payload));

      case 'deleteMedia':
        return jsonResponse_(handleDeleteMedia_(ss, payload));

      case 'updateConfig':
        return jsonResponse_(handleUpdateConfig_(ss, payload));

      case 'updatePublicProfile':
        return jsonResponse_(handleUpdatePublicProfile_(ss, payload));

      default:
        return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

// ----------------------------------------------------------------------------
// 3. Action Handlers
// ----------------------------------------------------------------------------
function handleBootstrap_(ss) {
  var groupSheet = ensureSheetWithHeaders_(ss, '_Sidebar_Groups', SYSTEM_TABS._Sidebar_Groups);
  if (groupSheet.getLastRow() <= 1) {
    var initIso = new Date().toISOString();
    var initGroups = [
      ['grp_life', 'life', 'লাইফ ডোমেইনসমূহ', 'Life Domains', 1, initIso],
      ['grp_business', 'business', 'বিজনেস ও প্রজেক্ট', 'Businesses & Projects', 2, initIso],
    ];
    groupSheet.getRange(2, 1, initGroups.length, initGroups[0].length).setValues(initGroups);
  }
  ensureSheetWithHeaders_(ss, 'Public_Projects', SYSTEM_TABS.Public_Projects);
  ensureSheetWithHeaders_(ss, 'Public_Experience', SYSTEM_TABS.Public_Experience);
  ensureSheetWithHeaders_(ss, 'Media_Index', SYSTEM_TABS.Media_Index);
  var auditSheet = ensureSheetWithHeaders_(ss, '_Security_Audit_Log', SYSTEM_TABS._Security_Audit_Log);

  var configRows = readSheetObjects_(ss.getSheetByName('_System_Config'));
  var configMap = {};
  for (var i = 0; i < configRows.length; i++) {
    var k = String(configRows[i].key || '');
    if (!k) continue;
    // Never expose raw PIN hash to client state; send boolean flag only
    if (k === 'security_pin_hash') {
      configMap['security_pin_enabled'] = String(configRows[i].value || '').trim() ? 'true' : 'false';
      continue;
    }
    configMap[k] = configRows[i].value;
  }
  if (!configMap['security_pin_enabled']) {
    configMap['security_pin_enabled'] = 'false';
  }

  var sidebarGroups = readSheetObjects_(groupSheet);
  var workspaces = readSheetObjects_(ss.getSheetByName('_Workspaces'));
  var schemas = readSheetObjects_(ss.getSheetByName('_Schema_Registry'));

  var domainRecords = {};
  for (var w = 0; w < workspaces.length; w++) {
    var ws = workspaces[w];
    if (ws.status === 'deleted') continue;
    var tab = ss.getSheetByName(ws.sheet_tab);
    domainRecords[ws.id] = tab ? readSheetObjects_(tab) : [];
  }

  var profileRows = readSheetObjects_(ss.getSheetByName('Public_Profile'));
  var publicProfile = {};
  for (var p = 0; p < profileRows.length; p++) {
    publicProfile[profileRows[p].key] = profileRows[p].value;
  }

  var allAudits = readSheetObjects_(auditSheet);
  allAudits.sort(function (a, b) {
    return String(b.timestamp || '').localeCompare(String(a.timestamp || ''));
  });
  var recentAudits = allAudits.slice(0, 150);

  var planSheet = ensureSheetWithHeaders_(ss, 'Plan_Nodes', SYSTEM_TABS.Plan_Nodes);
  var notesSheet = ensureSheetWithHeaders_(ss, 'Knowledge_Notes', SYSTEM_TABS.Knowledge_Notes);
  var contactsSheet = ensureSheetWithHeaders_(
    ss,
    'Contacts_Directory',
    SYSTEM_TABS.Contacts_Directory,
  );

  return {
    ok: true,
    data: {
      config: configMap,
      sidebarGroups: sidebarGroups,
      workspaces: workspaces,
      schemas: schemas,
      domainRecords: domainRecords,
      habits: readSheetObjects_(ss.getSheetByName('Discipline_Habits')),
      habitLogs: readSheetObjects_(ss.getSheetByName('Discipline_Habit_Logs')),
      routineBlocks: readSheetObjects_(ss.getSheetByName('Routine_Blocks')),
      reviews: readSheetObjects_(ss.getSheetByName('Reviews_Journal')),
      goals: readSheetObjects_(ss.getSheetByName('Goals_Milestones')),
      accounts: readSheetObjects_(ss.getSheetByName('Finance_Accounts')),
      ledger: readSheetObjects_(ss.getSheetByName('Finance_Ledger')),
      budgets: readSheetObjects_(ss.getSheetByName('Finance_Budgets')),
      portfolio: readSheetObjects_(ss.getSheetByName('Finance_Portfolio')),
      media: readSheetObjects_(ss.getSheetByName('Media_Index')),
      publicProfile: publicProfile,
      publicProjects: readSheetObjects_(ss.getSheetByName('Public_Projects')),
      publicExperience: readSheetObjects_(ss.getSheetByName('Public_Experience')),
      writings: readSheetObjects_(ss.getSheetByName('Writings')),
      socialDrafts: readSheetObjects_(ss.getSheetByName('Social_Drafts')),
      planNodes: readSheetObjects_(planSheet),
      knowledgeNotes: readSheetObjects_(notesSheet),
      contacts: readSheetObjects_(contactsSheet),
      auditLogs: recentAudits,
    },
  };
}

function handleGetSecurityState_(ss) {
  var configRows = readSheetObjects_(ss.getSheetByName('_System_Config'));
  var sessionEpoch = '1';
  var pinHash = '';
  for (var i = 0; i < configRows.length; i++) {
    if (configRows[i].key === 'session_epoch' && configRows[i].value) {
      sessionEpoch = String(configRows[i].value);
    }
    if (configRows[i].key === 'security_pin_hash' && configRows[i].value) {
      pinHash = String(configRows[i].value);
    }
  }
  return {
    ok: true,
    sessionEpoch: sessionEpoch,
    securityPinHash: pinHash,
    hasPin: Boolean(pinHash),
  };
}

function handleAppendAuditLog_(ss, payload) {
  var auditSheet = ensureSheetWithHeaders_(ss, '_Security_Audit_Log', SYSTEM_TABS._Security_Audit_Log);
  var nowIso = new Date().toISOString();
  var entry = {
    id: 'aud_' + Utilities.getUuid().slice(0, 8),
    timestamp: String(payload.timestamp || nowIso),
    event_type: String(payload.event_type || 'security_event').slice(0, 80),
    actor: String(payload.actor || 'admin').slice(0, 60),
    ip_address: String(payload.ip_address || 'unknown').slice(0, 64),
    target: String(payload.target || '').slice(0, 120),
    status: String(payload.status || 'info').slice(0, 40),
    details: String(payload.details || '').slice(0, 500),
  };
  var headers = getHeaders_(auditSheet);
  var rowVals = [];
  for (var i = 0; i < headers.length; i++) {
    rowVals.push(entry[headers[i]] !== undefined ? entry[headers[i]] : '');
  }
  auditSheet.appendRow(rowVals);
  return { ok: true, entry: entry };
}

function scrubPrivateMentions_(text) {
  if (!text) return '';
  return String(text).replace(/\[\[([a-z_]+):([^|\]]+)\|([^\]]+)\]\]/gi, function (_, type, _id, label) {
    var t = String(type || '').toLowerCase();
    if (t === 'date') return label;
    if (t === 'finance' || t === 'contact') return '[Private Reference]';
    return label;
  });
}

function handleGetPublicBundle_(ss) {
  var profileRows = readSheetObjects_(ss.getSheetByName('Public_Profile'));
  var publicProfile = {};
  for (var p = 0; p < profileRows.length; p++) {
    publicProfile[profileRows[p].key] = profileRows[p].value;
  }

  var allWritings = readSheetObjects_(ss.getSheetByName('Writings'));
  var publishedWritings = [];
  for (var i = 0; i < allWritings.length; i++) {
    if (String(allWritings[i].status).toLowerCase() === 'published') {
      publishedWritings.push(allWritings[i]);
    }
  }

  var allProjects = readSheetObjects_(ss.getSheetByName('Public_Projects'));
  var visibleProjects = [];
  for (var j = 0; j < allProjects.length; j++) {
    if (String(allProjects[j].visible) !== 'false') {
      visibleProjects.push(allProjects[j]);
    }
  }

  var allExp = readSheetObjects_(ss.getSheetByName('Public_Experience'));
  var visibleExp = [];
  for (var k = 0; k < allExp.length; k++) {
    if (String(allExp[k].visible) !== 'false') {
      visibleExp.push(allExp[k]);
    }
  }

  var allPlans = readSheetObjects_(ss.getSheetByName('Plan_Nodes'));
  var publicRoadmaps = [];
  for (var r = 0; r < allPlans.length; r++) {
    if (String(allPlans[r].is_public) === 'true') {
      publicRoadmaps.push({
        id: allPlans[r].id,
        parent_id: allPlans[r].parent_id || '',
        title: allPlans[r].title || '',
        node_type: allPlans[r].node_type || 'milestone',
        status: allPlans[r].status || 'todo',
        due_date: allPlans[r].due_date || '',
        progress_pct: Number(allPlans[r].progress_pct) || 0,
        summary: scrubPrivateMentions_(allPlans[r].rich_content || '').slice(0, 320),
      });
    }
  }

  var allNotes = readSheetObjects_(ss.getSheetByName('Knowledge_Notes'));
  var publicNotes = [];
  for (var n = 0; n < allNotes.length; n++) {
    if (String(allNotes[n].is_public) === 'true') {
      publicNotes.push({
        id: allNotes[n].id,
        title: allNotes[n].title || '',
        category: allNotes[n].category || 'Note',
        tags: allNotes[n].tags || '',
        content: scrubPrivateMentions_(allNotes[n].content || ''),
        updated_at: allNotes[n].updated_at || allNotes[n].created_at || '',
      });
    }
  }

  var allMedia = readSheetObjects_(ss.getSheetByName('Media_Index'));
  var publicGallery = [];
  for (var m = 0; m < allMedia.length; m++) {
    if (
      String(allMedia[m].is_public) === 'true' &&
      String(allMedia[m].mime_type || '').indexOf('image/') === 0
    ) {
      publicGallery.push({
        id: allMedia[m].id,
        file_name: allMedia[m].file_name || '',
        preview_url: allMedia[m].preview_url || '',
        drive_url: allMedia[m].drive_url || '',
        tags: allMedia[m].tags || '',
        uploaded_at: allMedia[m].uploaded_at || '',
      });
    }
  }

  return {
    ok: true,
    data: {
      publicProfile: publicProfile,
      publicProjects: visibleProjects,
      publicExperience: visibleExp,
      writings: publishedWritings,
      publicRoadmaps: publicRoadmaps,
      publicNotes: publicNotes,
      publicGallery: publicGallery,
    },
  };
}

function handleUpsertRow_(ss, payload) {
  var sheetName = String(payload.sheetName || '').trim();
  var rowObj = payload.row || {};
  if (!sheetName) throw new Error('sheetName is required');
  if (sheetName === '_Security_Audit_Log') {
    throw new Error('Audit log rows are append-only.');
  }

  var sheet = ss.getSheetByName(sheetName);
  if (!sheet && SYSTEM_TABS[sheetName]) {
    sheet = ensureSheetWithHeaders_(ss, sheetName, SYSTEM_TABS[sheetName]);
  }
  if (!sheet) {
    throw new Error('Sheet tab not found: ' + sheetName);
  }

  var nowIso = new Date().toISOString();
  if (!rowObj.id) {
    rowObj.id = 'rec_' + Utilities.getUuid().slice(0, 8);
  }
  if (!rowObj.created_at) {
    rowObj.created_at = nowIso;
  }
  rowObj.updated_at = nowIso;

  var headers = getHeaders_(sheet);
  var objKeys = Object.keys(rowObj);
  var addedHeader = false;
  for (var k = 0; k < objKeys.length; k++) {
    if (headers.indexOf(objKeys[k]) === -1) {
      headers.push(objKeys[k]);
      addedHeader = true;
    }
  }
  if (addedHeader) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }

  var idColIndex = headers.indexOf('id');
  var existingRowIndex = -1;
  if (idColIndex !== -1 && sheet.getLastRow() > 1) {
    var ids = sheet.getRange(2, idColIndex + 1, sheet.getLastRow() - 1, 1).getValues();
    for (var r = 0; r < ids.length; r++) {
      if (String(ids[r][0]) === String(rowObj.id)) {
        existingRowIndex = r + 2;
        break;
      }
    }
  }

  var valuesRow = [];
  for (var h = 0; h < headers.length; h++) {
    var key = headers[h];
    var val = rowObj[key];
    if (val === undefined || val === null) {
      valuesRow.push('');
    } else if (typeof val === 'object') {
      valuesRow.push(JSON.stringify(val));
    } else {
      valuesRow.push(val);
    }
  }

  if (existingRowIndex > 1) {
    sheet.getRange(existingRowIndex, 1, 1, headers.length).setValues([valuesRow]);
  } else {
    sheet.appendRow(valuesRow);
  }

  return { ok: true, row: rowObj };
}

function handleDeleteRow_(ss, payload) {
  var sheetName = String(payload.sheetName || '').trim();
  var id = String(payload.id || '').trim();
  if (!sheetName || !id) throw new Error('sheetName and id are required');
  if (sheetName === '_Security_Audit_Log') {
    throw new Error('Security audit logs are immutable and cannot be deleted.');
  }

  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { ok: true, deleted: false };
  }

  var headers = getHeaders_(sheet);
  var idColIndex = headers.indexOf('id');
  if (idColIndex === -1) return { ok: false, error: 'No id column in ' + sheetName };

  var ids = sheet.getRange(2, idColIndex + 1, sheet.getLastRow() - 1, 1).getValues();
  for (var r = ids.length - 1; r >= 0; r--) {
    if (String(ids[r][0]) === id) {
      sheet.deleteRow(r + 2);
      return { ok: true, deleted: true, id: id };
    }
  }

  return { ok: true, deleted: false };
}

function handleBulkDeleteRows_(ss, payload) {
  var sheetName = String(payload.sheetName || '').trim();
  var idsList = Array.isArray(payload.ids) ? payload.ids : [];
  if (!sheetName) throw new Error('sheetName is required');
  if (sheetName === '_Security_Audit_Log') {
    throw new Error('Security audit logs are immutable and cannot be deleted.');
  }
  if (idsList.length === 0) return { ok: true, deletedCount: 0 };

  var idSet = {};
  for (var i = 0; i < idsList.length; i++) {
    idSet[String(idsList[i])] = true;
  }

  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { ok: true, deletedCount: 0 };
  }

  var headers = getHeaders_(sheet);
  var idColIndex = headers.indexOf('id');
  if (idColIndex === -1) throw new Error('No id column in ' + sheetName);

  var colValues = sheet.getRange(2, idColIndex + 1, sheet.getLastRow() - 1, 1).getValues();
  var deletedCount = 0;
  for (var r = colValues.length - 1; r >= 0; r--) {
    var rowId = String(colValues[r][0]);
    if (idSet[rowId]) {
      sheet.deleteRow(r + 2);
      deletedCount++;
    }
  }

  return { ok: true, deletedCount: deletedCount };
}

function handleBulkUpdateRows_(ss, payload) {
  var sheetName = String(payload.sheetName || '').trim();
  var idsList = Array.isArray(payload.ids) ? payload.ids : [];
  var updates = payload.updates || {};
  if (!sheetName) throw new Error('sheetName is required');
  if (sheetName === '_Security_Audit_Log') {
    throw new Error('Security audit logs are immutable.');
  }
  if (idsList.length === 0) return { ok: true, updatedCount: 0 };

  var idSet = {};
  for (var i = 0; i < idsList.length; i++) {
    idSet[String(idsList[i])] = true;
  }

  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { ok: true, updatedCount: 0 };
  }

  var headers = getHeaders_(sheet);
  var idColIndex = headers.indexOf('id');
  if (idColIndex === -1) throw new Error('No id column in ' + sheetName);

  var updateKeys = Object.keys(updates);
  var nowIso = new Date().toISOString();
  var dataRange = sheet.getDataRange();
  var values = dataRange.getValues();
  var updatedCount = 0;

  for (var r = 1; r < values.length; r++) {
    var rowId = String(values[r][idColIndex]);
    if (!idSet[rowId]) continue;
    for (var k = 0; k < updateKeys.length; k++) {
      var uKey = updateKeys[k];
      var colIdx = headers.indexOf(uKey);
      if (colIdx !== -1 && uKey !== 'id') {
        values[r][colIdx] = updates[uKey];
      }
    }
    var updIdx = headers.indexOf('updated_at');
    if (updIdx !== -1) values[r][updIdx] = nowIso;
    updatedCount++;
  }

  if (updatedCount > 0) {
    dataRange.setValues(values);
  }
  return { ok: true, updatedCount: updatedCount };
}

function getTargetParentFolder_(ss, category) {
  var configRows = readSheetObjects_(ss.getSheetByName('_System_Config'));
  var configByKey = {};
  for (var i = 0; i < configRows.length; i++) {
    configByKey[configRows[i].key] = configRows[i].value;
  }

  var folderKey =
    category === 'life'
      ? 'life_domains_folder_id'
      : category === 'business'
        ? 'businesses_folder_id'
        : 'workspaces_folder_id';
  var folderSubName =
    category === 'life' ? 'Life_Domains' : category === 'business' ? 'Businesses' : 'Workspaces';

  var parentFolderId = configByKey[folderKey] || '';
  var parentFolder = null;
  if (parentFolderId) {
    try {
      var f = DriveApp.getFolderById(parentFolderId);
      if (f && !f.isTrashed()) parentFolder = f;
    } catch (e) {
      parentFolder = null;
    }
  }
  if (!parentFolder) {
    var root = getOrCreateFolder_(DriveApp.getRootFolder(), ROOT_FOLDER_NAME);
    parentFolder = getOrCreateFolder_(root, folderSubName);
    upsertKeyValues_(ss.getSheetByName('_System_Config'), {
      root_folder_id: root.getId(),
    });
    var patch = {};
    patch[folderKey] = parentFolder.getId();
    upsertKeyValues_(ss.getSheetByName('_System_Config'), patch);
  }
  return parentFolder;
}

function isFolderInsideLifeOSRoot_(ss, folder) {
  try {
    var configRows = readSheetObjects_(ss.getSheetByName('_System_Config'));
    var rootId = '';
    for (var i = 0; i < configRows.length; i++) {
      if (configRows[i].key === 'root_folder_id') {
        rootId = String(configRows[i].value || '');
        break;
      }
    }
    if (!rootId) return false;

    var current = folder;
    for (var depth = 0; depth < 6; depth++) {
      var parents = current.getParents();
      if (!parents.hasNext()) break;
      var p = parents.next();
      if (p.getId() === rootId) return true;
      current = p;
    }
    return false;
  } catch (e) {
    return false;
  }
}

function handleCreateWorkspace_(ss, payload) {
  var nameBn = String(payload.name_bn || payload.name_en || '').trim();
  var nameEn = String(payload.name_en || payload.name_bn || '').trim();
  var category = String(payload.category || 'life').trim();
  var icon = String(payload.icon || 'Compass').trim();
  if (!nameEn) throw new Error('Workspace name is required');

  var slugBase = nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!slugBase) slugBase = 'space_' + Utilities.getUuid().slice(0, 6);

  var id = 'ws_' + slugBase + '_' + Utilities.getUuid().slice(0, 4);
  var tabPrefix = category === 'life' ? 'Life_' : category === 'business' ? 'Biz_' : 'Space_';
  var tabName = tabPrefix + slugBase.slice(0, 22);
  var suffix = 1;
  while (ss.getSheetByName(tabName)) {
    tabName = tabPrefix + slugBase.slice(0, 18) + '_' + suffix;
    suffix++;
  }

  var defaultCols = ['id', 'created_at', 'updated_at', 'title', 'category', 'status', 'date', 'amount', 'notes', 'drive_file_url'];
  ensureSheetWithHeaders_(ss, tabName, defaultCols);

  var parentFolder = getTargetParentFolder_(ss, category);
  var wsFolder = getOrCreateFolder_(parentFolder, nameEn);

  var nowIso = new Date().toISOString();
  var wsSheet = ss.getSheetByName('_Workspaces');
  var sortOrder = wsSheet.getLastRow();

  var wsRow = {
    id: id,
    slug: slugBase,
    name_bn: nameBn,
    name_en: nameEn,
    category: category,
    sheet_tab: tabName,
    drive_folder_id: wsFolder.getId(),
    icon: icon,
    status: 'active',
    sort_order: sortOrder,
    created_at: nowIso,
  };
  handleUpsertRow_(ss, { sheetName: '_Workspaces', row: wsRow });

  var starterFields = [
    { key: 'title', bn: 'শিরোনাম / কাজ', en: 'Title / Task', type: 'text', opts: '[]', req: true, order: 1 },
    { key: 'category', bn: 'ক্যাটাগরি', en: 'Category', type: 'select', opts: '["Operations","Sales","Marketing","Legal","Product"]', req: false, order: 2 },
    { key: 'status', bn: 'অবস্থা', en: 'Status', type: 'select', opts: '["Planned","Active","Review","Completed"]', req: false, order: 3 },
    { key: 'date', bn: 'তারিখ', en: 'Date', type: 'date', opts: '[]', req: false, order: 4 },
    { key: 'amount', bn: 'অর্থের পরিমাণ', en: 'Amount', type: 'number', opts: '[]', req: false, order: 5 },
    { key: 'notes', bn: 'বিস্তারিত নোট', en: 'Notes', type: 'textarea', opts: '[]', req: false, order: 6 },
    { key: 'drive_file_url', bn: 'ফাইল লিংক', en: 'Drive Attachment', type: 'url', opts: '[]', req: false, order: 7 },
  ];

  var createdFields = [];
  for (var f = 0; f < starterFields.length; f++) {
    var sf = starterFields[f];
    var fldObj = {
      id: 'fld_' + Utilities.getUuid().slice(0, 8),
      workspace_id: id,
      field_key: sf.key,
      label_bn: sf.bn,
      label_en: sf.en,
      field_type: sf.type,
      options_json: sf.opts,
      required: sf.req,
      sort_order: sf.order,
      visible: true,
      created_at: nowIso,
    };
    handleUpsertRow_(ss, { sheetName: '_Schema_Registry', row: fldObj });
    createdFields.push(fldObj);
  }

  return { ok: true, workspace: wsRow, schemas: createdFields };
}

function handleUpdateWorkspace_(ss, payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw new Error('Workspace id is required');

  var wsSheet = ss.getSheetByName('_Workspaces');
  var rows = readSheetObjects_(wsSheet);
  var existing = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
      existing = rows[i];
      break;
    }
  }
  if (!existing) throw new Error('Workspace not found');

  var nextNameEn = String(payload.name_en || existing.name_en || existing.name_bn).trim();
  var nextCategory = String(payload.category || existing.category || 'life').trim();
  var folderId = String(payload.drive_folder_id || existing.drive_folder_id || '').trim();

  // In-place Google Drive folder sync (rename + move group folder)
  var targetParent = getTargetParentFolder_(ss, nextCategory);
  var syncedFolder = null;

  if (folderId) {
    try {
      syncedFolder = DriveApp.getFolderById(folderId);
      if (syncedFolder && syncedFolder.isTrashed()) {
        syncedFolder.setTrashed(false);
      }
      if (syncedFolder) {
        if (nextNameEn && syncedFolder.getName() !== nextNameEn) {
          syncedFolder.setName(nextNameEn);
        }
        if (existing.category !== nextCategory) {
          syncedFolder.moveTo(targetParent);
        }
      }
    } catch (err) {
      Logger.log('Drive folder sync notice: ' + err.message);
      syncedFolder = null;
    }
  }

  if (!syncedFolder && nextNameEn) {
    syncedFolder = getOrCreateFolder_(targetParent, nextNameEn);
    payload.drive_folder_id = syncedFolder.getId();
  }

  return handleUpsertRow_(ss, { sheetName: '_Workspaces', row: payload });
}

function handleDeleteWorkspace_(ss, payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw new Error('Workspace id is required');
  var hardDelete = Boolean(payload.hardDelete);

  var wsSheet = ss.getSheetByName('_Workspaces');
  var rows = readSheetObjects_(wsSheet);
  var target = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
      target = rows[i];
      break;
    }
  }
  if (!target) {
    return { ok: false, error: 'Workspace not found' };
  }

  if (!hardDelete) {
    target.status = 'archived';
    return handleUpsertRow_(ss, { sheetName: '_Workspaces', row: target });
  }

  // Permanent Purge: Trash Drive folder + Delete Sheet Tab + Clean Schema + Remove Workspace Row
  if (target.drive_folder_id) {
    try {
      var folder = DriveApp.getFolderById(String(target.drive_folder_id));
      if (folder && isFolderInsideLifeOSRoot_(ss, folder)) {
        folder.setTrashed(true);
      }
    } catch (err) {
      Logger.log('Drive trash notice: ' + err.message);
    }
  }

  if (target.sheet_tab && !SYSTEM_TABS[target.sheet_tab]) {
    var dataSheet = ss.getSheetByName(String(target.sheet_tab));
    if (dataSheet && ss.getSheets().length > 1) {
      ss.deleteSheet(dataSheet);
    }
  }

  // Remove associated schema fields
  var schemaSheet = ss.getSheetByName('_Schema_Registry');
  if (schemaSheet && schemaSheet.getLastRow() > 1) {
    var schemaHeaders = getHeaders_(schemaSheet);
    var wsColIdx = schemaHeaders.indexOf('workspace_id');
    if (wsColIdx !== -1) {
      var wsIds = schemaSheet.getRange(2, wsColIdx + 1, schemaSheet.getLastRow() - 1, 1).getValues();
      for (var s = wsIds.length - 1; s >= 0; s--) {
        if (String(wsIds[s][0]) === id) {
          schemaSheet.deleteRow(s + 2);
        }
      }
    }
  }

  handleDeleteRow_(ss, { sheetName: '_Workspaces', id: id });
  return { ok: true, purged: true, id: id };
}

function handleRestoreWorkspace_(ss, payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw new Error('Workspace id is required');

  var wsSheet = ss.getSheetByName('_Workspaces');
  var rows = readSheetObjects_(wsSheet);
  var target = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
      target = rows[i];
      break;
    }
  }
  if (!target) return { ok: false, error: 'Workspace not found' };

  target.status = 'active';

  // Ensure sheet tab exists
  if (target.sheet_tab) {
    var defaultCols = ['id', 'created_at', 'updated_at', 'title', 'category', 'status', 'date', 'amount', 'notes', 'drive_file_url'];
    ensureSheetWithHeaders_(ss, String(target.sheet_tab), defaultCols);
  }

  // Restore or recreate Drive folder
  var parentFolder = getTargetParentFolder_(ss, String(target.category || 'life'));
  var restoredFolder = null;
  if (target.drive_folder_id) {
    try {
      restoredFolder = DriveApp.getFolderById(String(target.drive_folder_id));
      if (restoredFolder.isTrashed()) restoredFolder.setTrashed(false);
    } catch (e) {
      restoredFolder = null;
    }
  }
  if (!restoredFolder) {
    restoredFolder = getOrCreateFolder_(parentFolder, String(target.name_en || target.name_bn || id));
    target.drive_folder_id = restoredFolder.getId();
  }

  return handleUpsertRow_(ss, { sheetName: '_Workspaces', row: target });
}

function handleAuditStorage_(ss) {
  var workspaces = readSheetObjects_(ss.getSheetByName('_Workspaces'));
  var wsByFolderId = {};
  var wsByTab = {};
  for (var i = 0; i < workspaces.length; i++) {
    var w = workspaces[i];
    if (w.drive_folder_id) wsByFolderId[String(w.drive_folder_id)] = w;
    if (w.sheet_tab) wsByTab[String(w.sheet_tab)] = w;
  }

  var groups = ['life', 'business', 'other'];
  var driveFolders = [];

  for (var g = 0; g < groups.length; g++) {
    var grpKey = groups[g];
    var parent = getTargetParentFolder_(ss, grpKey);
    var subFolders = parent.getFolders();
    while (subFolders.hasNext()) {
      var f = subFolders.next();
      if (f.isTrashed()) continue;
      var fid = f.getId();
      var matched = wsByFolderId[fid] || null;
      var fileCount = 0;
      var filesIter = f.getFiles();
      while (filesIter.hasNext()) {
        filesIter.next();
        fileCount++;
      }

      var status = 'orphan';
      if (matched) {
        if (matched.status === 'archived') status = 'archived_ws';
        else if (matched.status === 'deleted') status = 'orphan';
        else if (f.getName() !== String(matched.name_en || '').trim()) status = 'name_mismatch';
        else status = 'linked';
      }

      driveFolders.push({
        folderId: fid,
        folderName: f.getName(),
        parentGroup: parent.getName(),
        url: f.getUrl(),
        fileCount: fileCount,
        matchedWorkspaceId: matched ? matched.id : '',
        matchedWorkspaceName: matched ? (matched.name_en || matched.name_bn) : '',
        workspaceStatus: matched ? matched.status : 'none',
        status: status,
      });
    }
  }

  // Scan extra/orphan sheet tabs
  var sheets = ss.getSheets();
  var extraTabs = [];
  for (var s = 0; s < sheets.length; s++) {
    var name = sheets[s].getName();
    if (!SYSTEM_TABS[name] && !wsByTab[name]) {
      extraTabs.push({
        tabName: name,
        rowCount: Math.max(0, sheets[s].getLastRow() - 1),
      });
    }
  }

  return {
    ok: true,
    driveFolders: driveFolders,
    extraTabs: extraTabs,
    totalSheets: sheets.length,
  };
}

function handleCleanupDriveFolders_(ss, payload) {
  var ops = Array.isArray(payload.operations) ? payload.operations : [];
  var processed = 0;
  var workspaces = readSheetObjects_(ss.getSheetByName('_Workspaces'));
  var wsById = {};
  for (var i = 0; i < workspaces.length; i++) {
    wsById[workspaces[i].id] = workspaces[i];
  }

  for (var j = 0; j < ops.length; j++) {
    var op = ops[j] || {};
    if (op.action === 'trash' && op.folderId) {
      try {
        var folder = DriveApp.getFolderById(String(op.folderId));
        if (folder && isFolderInsideLifeOSRoot_(ss, folder)) {
          folder.setTrashed(true);
          processed++;
        }
      } catch (e) {
        Logger.log('Cleanup trash error: ' + e.message);
      }
    } else if (op.action === 'rename_sync' && op.folderId && op.workspaceId) {
      try {
        var ws = wsById[op.workspaceId];
        var folderToRename = DriveApp.getFolderById(String(op.folderId));
        if (ws && folderToRename && isFolderInsideLifeOSRoot_(ss, folderToRename)) {
          var targetName = String(ws.name_en || ws.name_bn || '').trim();
          if (targetName) folderToRename.setName(targetName);
          processed++;
        }
      } catch (e2) {
        Logger.log('Cleanup rename error: ' + e2.message);
      }
    } else if (op.action === 'delete_tab' && op.tabName) {
      var tName = String(op.tabName);
      if (!SYSTEM_TABS[tName]) {
        var tab = ss.getSheetByName(tName);
        if (tab && ss.getSheets().length > 1) {
          ss.deleteSheet(tab);
          processed++;
        }
      }
    }
  }

  return { ok: true, processed: processed };
}

function handleSaveSchemaField_(ss, payload) {
  var field = payload || {};
  if (!field.workspace_id || !field.field_key) {
    throw new Error('workspace_id and field_key are required');
  }
  var oldKey = field.old_field_key ? String(field.old_field_key).trim() : '';
  delete field.old_field_key;

  field.field_key = String(field.field_key)
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  var res = handleUpsertRow_(ss, { sheetName: '_Schema_Registry', row: field });

  var workspaces = readSheetObjects_(ss.getSheetByName('_Workspaces'));
  for (var i = 0; i < workspaces.length; i++) {
    if (workspaces[i].id === field.workspace_id) {
      var targetSheet = ss.getSheetByName(workspaces[i].sheet_tab);
      if (targetSheet) {
        var headers = getHeaders_(targetSheet);
        if (oldKey && oldKey !== field.field_key) {
          var oldIdx = headers.indexOf(oldKey);
          if (oldIdx !== -1 && headers.indexOf(field.field_key) === -1) {
            headers[oldIdx] = field.field_key;
            targetSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
          }
        } else if (headers.indexOf(field.field_key) === -1) {
          headers.push(field.field_key);
          targetSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        }
      }
      break;
    }
  }

  return res;
}

function handleDeleteSchemaField_(ss, payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw new Error('Field id is required');

  if (payload.deleteColumn) {
    var schemaRows = readSheetObjects_(ss.getSheetByName('_Schema_Registry'));
    var fld = null;
    for (var i = 0; i < schemaRows.length; i++) {
      if (schemaRows[i].id === id) {
        fld = schemaRows[i];
        break;
      }
    }
    if (fld && fld.field_key && fld.field_key !== 'id' && fld.field_key !== 'created_at' && fld.field_key !== 'updated_at') {
      var workspaces = readSheetObjects_(ss.getSheetByName('_Workspaces'));
      for (var w = 0; w < workspaces.length; w++) {
        if (workspaces[w].id === fld.workspace_id) {
          var targetSheet = ss.getSheetByName(workspaces[w].sheet_tab);
          if (targetSheet) {
            var headers = getHeaders_(targetSheet);
            var colIdx = headers.indexOf(fld.field_key);
            if (colIdx !== -1) {
              targetSheet.deleteColumn(colIdx + 1);
            }
          }
          break;
        }
      }
    }
  }

  return handleDeleteRow_(ss, { sheetName: '_Schema_Registry', id: id });
}

function resolveMediaFolder_(ss, workspaceId, isPublic) {
  if (isPublic) {
    var cfg = readSheetObjects_(ss.getSheetByName('_System_Config'));
    for (var c = 0; c < cfg.length; c++) {
      if (cfg[c].key === 'public_folder_id' && cfg[c].value) {
        try {
          return DriveApp.getFolderById(cfg[c].value);
        } catch (e) {}
      }
    }
    return getOrCreateFolder_(getOrCreateFolder_(DriveApp.getRootFolder(), ROOT_FOLDER_NAME), 'Public_Media');
  }

  var workspaces = readSheetObjects_(ss.getSheetByName('_Workspaces'));
  for (var w = 0; w < workspaces.length; w++) {
    if (workspaces[w].id === workspaceId && workspaces[w].drive_folder_id) {
      try {
        return DriveApp.getFolderById(workspaces[w].drive_folder_id);
      } catch (e) {}
    }
  }
  return getOrCreateFolder_(DriveApp.getRootFolder(), ROOT_FOLDER_NAME);
}

function handleUploadMedia_(ss, payload) {
  var fileName = String(payload.fileName || 'upload.bin').trim();
  var mimeType = String(payload.mimeType || 'application/octet-stream').trim();
  var base64Data = String(payload.base64Data || '');
  var workspaceId = String(payload.workspaceId || 'general');
  var tags = String(payload.tags || '');
  var isPublic = Boolean(payload.isPublic);

  if (!base64Data) throw new Error('No file data provided');

  var decoded = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(decoded, mimeType, fileName);
  var targetFolder = resolveMediaFolder_(ss, workspaceId, isPublic);

  var file = targetFolder.createFile(blob);
  if (isPublic) {
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (err) {
      Logger.log('Sharing notice: ' + err.message);
    }
  }

  var fileId = file.getId();
  var mediaRow = {
    id: 'med_' + Utilities.getUuid().slice(0, 8),
    file_name: file.getName(),
    mime_type: mimeType,
    size_bytes: file.getSize(),
    drive_file_id: fileId,
    drive_url: file.getUrl(),
    preview_url: 'https://drive.google.com/uc?export=view&id=' + fileId,
    workspace_id: workspaceId,
    tags: tags,
    is_public: isPublic ? 'true' : 'false',
    uploaded_at: new Date().toISOString(),
  };

  handleUpsertRow_(ss, { sheetName: 'Media_Index', row: mediaRow });
  return { ok: true, media: mediaRow };
}

function handleUpdateMedia_(ss, payload) {
  var id = String(payload.id || '').trim();
  if (!id) throw new Error('Media id is required');

  var sheet = ensureSheetWithHeaders_(ss, 'Media_Index', SYSTEM_TABS.Media_Index);
  var rows = readSheetObjects_(sheet);
  var existing = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
      existing = rows[i];
      break;
    }
  }
  if (!existing) throw new Error('Media item not found');

  var nextName = String(payload.file_name || existing.file_name).trim();
  var nextWorkspaceId = String(payload.workspace_id || existing.workspace_id || 'general').trim();
  var nextTags = payload.tags !== undefined ? String(payload.tags) : String(existing.tags || '');
  var nextPublic = payload.is_public !== undefined ? String(payload.is_public) === 'true' : String(existing.is_public) === 'true';

  if (existing.drive_file_id) {
    try {
      var file = DriveApp.getFileById(String(existing.drive_file_id));
      if (nextName && file.getName() !== nextName) {
        file.setName(nextName);
      }
      var targetFolder = resolveMediaFolder_(ss, nextWorkspaceId, nextPublic);
      if (targetFolder) {
        file.moveTo(targetFolder);
      }
      try {
        if (nextPublic) {
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        } else {
          file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
        }
      } catch (shareErr) {
        Logger.log('Media sharing toggle notice: ' + shareErr.message);
      }
    } catch (err) {
      Logger.log('Drive file update notice: ' + err.message);
    }
  }

  var updatedRow = {
    id: existing.id,
    file_name: nextName,
    mime_type: existing.mime_type,
    size_bytes: existing.size_bytes,
    drive_file_id: existing.drive_file_id,
    drive_url: existing.drive_url,
    preview_url: existing.preview_url,
    workspace_id: nextWorkspaceId,
    tags: nextTags,
    is_public: nextPublic ? 'true' : 'false',
    uploaded_at: existing.uploaded_at,
  };

  return handleUpsertRow_(ss, { sheetName: 'Media_Index', row: updatedRow });
}

function handleDeleteMedia_(ss, payload) {
  var id = String(payload.id || '');
  var driveFileId = String(payload.driveFileId || '');
  if (driveFileId) {
    try {
      DriveApp.getFileById(driveFileId).setTrashed(true);
    } catch (err) {
      Logger.log('Drive trash notice: ' + err.message);
    }
  }
  return handleDeleteRow_(ss, { sheetName: 'Media_Index', id: id });
}

function handleUpdateConfig_(ss, payload) {
  upsertKeyValues_(ss.getSheetByName('_System_Config'), payload || {});
  return { ok: true };
}

function handleUpdatePublicProfile_(ss, payload) {
  upsertKeyValues_(ss.getSheetByName('Public_Profile'), payload || {});
  return { ok: true };
}

// ----------------------------------------------------------------------------
// 4. Helper Utilities
// ----------------------------------------------------------------------------
function verifySecret_(incomingSecret) {
  var props = PropertiesService.getScriptProperties();
  var stored = props.getProperty(SECRET_PROP_KEY) || props.getProperty(LEGACY_SECRET_PROP_KEY);
  if (!stored || !incomingSecret) return false;
  var a = String(stored);
  var b = String(incomingSecret);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getOrCreateFolder_(parentFolder, name) {
  var folders = parentFolder.getFoldersByName(name);
  if (folders.hasNext()) {
    return folders.next();
  }
  return parentFolder.createFolder(name);
}

function ensureSheetWithHeaders_(ss, tabName, requiredHeaders) {
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, requiredHeaders.length).setFontWeight('bold').setBackground('#f1f5f9');
  } else {
    var existing = getHeaders_(sheet);
    if (existing.length === 0) {
      sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, requiredHeaders.length).setFontWeight('bold').setBackground('#f1f5f9');
    } else {
      var changed = false;
      for (var i = 0; i < requiredHeaders.length; i++) {
        if (existing.indexOf(requiredHeaders[i]) === -1) {
          existing.push(requiredHeaders[i]);
          changed = true;
        }
      }
      if (changed) {
        sheet.getRange(1, 1, 1, existing.length).setValues([existing]);
      }
    }
  }
  return sheet;
}

function getHeaders_(sheet) {
  if (!sheet || sheet.getLastColumn() === 0) return [];
  var row = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var clean = [];
  for (var i = 0; i < row.length; i++) {
    if (String(row[i]).trim() !== '') {
      clean.push(String(row[i]).trim());
    }
  }
  return clean;
}

function readSheetObjects_(sheet) {
  if (!sheet || sheet.getLastRow() <= 1 || sheet.getLastColumn() === 0) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var results = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var hasValue = false;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var key = String(headers[c]).trim();
      if (!key) continue;
      var cellVal = row[c];
      if (cellVal instanceof Date) {
        cellVal = cellVal.toISOString();
      }
      if (cellVal !== '' && cellVal !== null && cellVal !== undefined) {
        hasValue = true;
      }
      obj[key] = cellVal;
    }
    if (hasValue) {
      results.push(obj);
    }
  }
  return results;
}

function ensureConfigDefaults_(sheet, defaults) {
  if (!sheet) return;
  var existingRows = readSheetObjects_(sheet);
  var existingKeys = {};
  for (var i = 0; i < existingRows.length; i++) {
    if (existingRows[i].key) {
      existingKeys[String(existingRows[i].key)] = true;
    }
  }
  var toInsert = {};
  var keys = Object.keys(defaults);
  for (var k = 0; k < keys.length; k++) {
    if (!existingKeys[keys[k]]) {
      toInsert[keys[k]] = defaults[keys[k]];
    }
  }
  if (Object.keys(toInsert).length > 0) {
    upsertKeyValues_(sheet, toInsert);
  }
}

function upsertKeyValues_(sheet, mapObj) {
  if (!sheet) return;
  var keys = Object.keys(mapObj);
  var nowIso = new Date().toISOString();
  var existingRows = sheet.getLastRow() > 1 ? sheet.getDataRange().getValues() : [];

  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var v = mapObj[k] !== undefined && mapObj[k] !== null ? String(mapObj[k]) : '';
    var foundRow = -1;
    for (var r = 1; r < existingRows.length; r++) {
      if (String(existingRows[r][0]) === k) {
        foundRow = r + 1;
        break;
      }
    }
    if (foundRow > 1) {
      sheet.getRange(foundRow, 1, 1, 3).setValues([[k, v, nowIso]]);
    } else {
      sheet.appendRow([k, v, nowIso]);
    }
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
