    import {
      RAPTOR_IPAM_SCHEMA,
      RAPTOR_IPAM_STORAGE_KEY,
      loadBaseIpamState,
      loadFullIpamState,
      loadSiteIpamState
    } from "./src/lib/ipamSeedData.mjs";

    let appState = null;

    const pageCopy = {
      home: ["Home", "Operational IPAM snapshot across active sites."],
      ipam: ["IPAM inventory", "Networks and address allocations."],
      assets: ["Asset inventory", "Wireless assets, LTE equipment, and onboard network endpoints."],
      devices: ["Device inventory", ""],
      manage: ["Management", "Networks, tenants, equipment, templates, roles, SSO, and controlled admin actions."],
      "change-log": ["Change log", "Standalone audit history across RAPTOR changes."]
    };
    const modalContent = {
      "csv-template": {
        title: "CSV template",
        body: `
          <div class="field"><label>Template columns</label><div class="code-box">site,network,subnet,gateway,vlan_id,official_name,function,vrf,tenant,asset_name,device_name,ip_address</div></div>
          <div class="two-col">
            <div class="field"><label>Validation</label><select><option>Strict column match</option><option>Suggest mappings</option></select></div>
            <div class="field"><label>Address handling</label><select><option>Allow .0 in greater than /24</option><option>Block .0 host use</option></select></div>
          </div>`
      },
      "import-ipam": {
        title: "Import IPAM",
        body: `
          <div class="form-note">Required columns: <strong>Asset Name</strong>, <strong>IP address</strong>, <strong>Device Name</strong>. Common spreadsheet aliases like Asset, IP, and Device are accepted during validation.</div>
          <div class="field"><label>IPAM CSV</label><input data-field="csvFile" type="file" accept=".csv,text/csv"></div>
          <div id="ipam-import-feedback" class="import-feedback" hidden></div>`
      },
      "export-csv": {
        title: "Export CSV",
        body: `
          <div class="two-col">
            <div class="field"><label>Export area</label><select><option>IPAM networks</option><option>Assets</option><option>Devices</option><option>Tenants</option></select></div>
            <div class="field"><label>Site scope</label><input value="Current visible scope" disabled></div>
          </div>
          <label class="toggle-field"><input type="checkbox" checked> Include current filters</label>`
      },
      "create-tenant": {
        title: "Create tenant",
        body: `
          <div class="two-col">
            <div class="field"><label>Tenant Name</label><input data-field="displayName" placeholder="Energy Operations"></div>
            <div class="field"><label>Tenant TLA</label><input data-field="name" placeholder="EnergyOPS"></div>
          </div>
          <div class="field"><label>Description</label><textarea data-field="description" placeholder="Logical network purpose or ownership context"></textarea></div>`
      },
      "create-site": {
        title: "Create site",
        body: `
          <div class="two-col">
            <div class="field"><label>Site name</label><input data-field="name" placeholder="Northstar Mine"></div>
            <div class="field"><label>Site TLA</label><input data-field="tla" maxlength="3" placeholder="CLB"></div>
          </div>
          <div class="field"><label>Description</label><textarea data-field="description" placeholder="Site or operating area description"></textarea></div>`
      },
      "create-vrf": () => ({
        title: "Create VRF",
        body: `
          <div class="two-col">
            <div class="field"><label>VRF name</label><input data-field="name" placeholder="OPS-DATA"></div>
            <div class="field"><label>Site</label><select data-field="site"${siteSelectAttributes()}>${siteOptionsHtml(defaultAssetSite())}</select></div>
          </div>
          <div class="field"><label>Description</label><textarea data-field="description" placeholder="Routing domain or firewall termination context"></textarea></div>`
      }),
      "create-tenant-type": {
        title: "Create tenant type",
        body: `
          <div class="two-col">
            <div class="field"><label>Type name</label><input placeholder="Operational"></div>
            <div class="field"><label>Default scope</label><select><option>Site-local</option><option>Global</option></select></div>
          </div>
          <div class="field"><label>Description</label><input placeholder="Used for production network ownership"></div>`
      },
      "create-network": () => ({
        title: "Create Network",
        body: networkModalFieldsHtml()
      }),
      "create-function": {
        title: "Create function",
        body: `
          <div class="field"><label>Function</label><input placeholder="Minestar"></div>
          <div class="field"><label>Description</label><input placeholder="Application or service carried on the VLAN"></div>`
      },
      "create-equipment": () => ({
        title: "Create device template",
        body: `
          <div class="two-col">
            <div class="field"><label>Template name</label><input data-field="name" placeholder="WGB"></div>
            <div class="field"><label>Device Acronym</label><input data-field="tla" maxlength="3" placeholder="WGB"></div>
          </div>
          <div class="field"><label>Description</label><textarea data-field="description" placeholder="What this device template is used for"></textarea></div>
          <label class="toggle-field template-imsi-toggle">
            <input type="checkbox" data-field="requiresImsi">
            Requires SIM / IMSI
          </label>
          <div class="asset-device-builder" id="template-interface-builder">
            <div class="asset-device-builder-header">
              <div class="asset-device-builder-title">
                <strong>Network interfaces</strong>
                <span>Add management, SVI, or application interfaces that this template normally requires.</span>
              </div>
              <button class="btn" type="button" id="add-template-interface-row">Add Interface</button>
            </div>
            <div class="asset-device-rows" id="template-interface-rows">
              ${templateInterfaceRowsHtml([{ name: "BVI 1", vlan: "", description: "Management interface" }])}
            </div>
          </div>`
      }),
      "create-asset-template": () => ({
        title: "Create asset template",
        body: `
          <div class="two-col">
            <div class="field"><label>Asset Type</label><input data-field="asset" placeholder="Truck"></div>
            <div class="field"><label>Role</label><input data-field="model" placeholder="CAT 789"></div>
          </div>
          <div class="field"><label>Acronym</label><input data-field="acronym" maxlength="12" placeholder="DT"></div>
          <label class="toggle-field template-violation-toggle">
            <input type="checkbox" data-field="flagTemplateMismatchViolation" checked>
            Flag asset as a Violation when it does not align to this template
          </label>
          <div class="asset-device-builder" id="template-device-builder">
            <div class="asset-device-builder-header">
              <div class="asset-device-builder-title">
                <strong>Template device types</strong>
                <span>Select each default device type and the VLAN number it should use at any site.</span>
              </div>
              <button class="btn" type="button" id="add-template-device-row">Add Device</button>
            </div>
            <div class="asset-device-rows" id="template-device-rows">
              ${templateDeviceRowsHtml([{ deviceTemplateId: appState.deviceTemplates[0]?.id || "", vlan: "2098" }])}
            </div>
          </div>`
      }),
      "create-equipment-type": {
        title: "Create type",
        body: `
          <div class="two-col">
            <div class="field"><label>Type name</label><input placeholder="Pit office"></div>
            <div class="field"><label>Applies to</label><select><option>Asset</option><option>Device</option><option>Equipment</option></select></div>
          </div>
          <div class="field"><label>Description</label><input placeholder="Used to classify inventory records"></div>`
      },
      "create-firmware": () => ({
        title: "Create firmware target",
        body: `
          <div class="two-col">
            <div class="field"><label>Model</label><input data-field="equipment" list="firmware-equipment-options" placeholder="IE2000">${deviceModelDatalistHtml("firmware-equipment-options")}</div>
            <div class="field"><label>Desired version</label><input data-field="version" placeholder="17.09.05"></div>
          </div>
          <div class="field"><label>Sites</label><select data-field="sites"${siteScopeSelectAttributes()}>${siteScopeOptionsHtml("All Sites")}</select></div>`
      }),
      "create-role-map": () => ({
        title: "Create role mapping",
        body: `
          <div class="two-col">
            <div class="field"><label>Site / Scope</label><select data-field="scope"${siteScopeSelectAttributes()}>${siteScopeOptionsHtml(defaultAssetSite())}</select></div>
            <div class="field"><label>RAPTOR Role</label><select data-field="roleId">${roleOptionsHtml("technologyTechnician")}</select></div>
          </div>
          <div class="two-col">
            <div class="field"><label>AD / Entra Group</label><input data-field="groupName" placeholder="GRP-RAPTOR-Northstar Mine-Technicians"></div>
            <div class="field"><label>Group Object ID</label><input data-field="groupObjectId" placeholder="To be supplied by identity team"></div>
          </div>
          <div class="two-col">
            <div class="field"><label>Auth Source</label><select data-field="authSource"><option>AD / Entra ID</option><option>FMGOPS</option></select></div>
            <div class="field"><label>Status</label><select data-field="status"><option>Planned</option><option>Active</option><option>Paused</option></select></div>
          </div>`
      }),
      "configure-sso": () => ({
        title: "SSO mapping",
        body: `
          <div class="two-col">
            <div class="field"><label>Auth source</label><select><option>Corp SSO</option><option>FMGOPS</option></select></div>
            <div class="field"><label>Default role</label><select>${roleOptionsHtml("technologyTechnician")}</select></div>
          </div>
          <div class="field"><label>Group claim</label><input placeholder="Group or claim name"></div>`
      }),
      asset: () => ({
        title: "Create asset",
        body: `
          ${assetNameTemplateFieldsHtml({
            placeholder: "Asset name",
            manualName: false,
            site: defaultAssetSite(),
            templateFieldHtml: `<div class="field"><label>Asset template</label><select data-field="assetTemplateId">${assetTemplateOptionsHtml("", false, defaultAssetSite())}</select></div>`
          })}
          <div class="asset-device-builder" id="asset-device-builder">
            <div class="asset-device-builder-header">
              <div class="asset-device-builder-title">
                <strong>Devices to create</strong>
                <span>Device types are prefilled. Add, remove, or change VLAN and IP before saving.</span>
              </div>
              <button class="btn" type="button" id="add-asset-device-row">Add Device</button>
            </div>
            <div class="asset-device-rows" id="asset-device-rows"></div>
          </div>`
      }),
      "rename-asset": {
        title: "Rename asset",
        body: `
          <div class="two-col">
            <div class="field"><label>Current asset</label><input placeholder="CBK-RBS-014"></div>
            <div class="field"><label>Official name</label><input placeholder="CBK-RBS-014"></div>
          </div>
          <label class="toggle-field"><input type="checkbox" checked> Update linked devices</label>`
      },
      "push-configs": {
        title: "Push configs",
        body: `
          <div class="two-col">
            <div class="field"><label>Target</label><select><option>Selected asset</option><option>Visible devices</option><option>Site</option></select></div>
            <div class="field"><label>Template</label><select><option>Management endpoint</option><option>WGB application VLAN</option><option>LTE layer 3</option></select></div>
          </div>
          <label class="toggle-field"><input type="checkbox" checked> Stage for review before pushing</label>`
      },
      device: () => ({
        title: "Add device",
        body: `
          ${(() => {
            const deviceSite = defaultAssetSite();
            const networkId = defaultAssetNetworkId(deviceSite);
            const siteField = roleHasAllSites()
              ? `<div class="two-col"><div class="field"><label>Site</label><select data-field="site">${siteOptionsHtml(deviceSite)}</select></div></div>`
              : "";
            return `
          <div class="two-col">
            <div class="field"><label>Device name</label><input data-field="name" placeholder="VLAN300_Minestar"></div>
            <div class="field"><label>Device Type</label><select data-field="deviceTemplateId">${deviceTemplateOptionsHtml("", false, deviceSite)}</select></div>
          </div>
          <div class="two-col">
            <div class="field"><label>Device Model</label><input data-field="model" list="device-model-options" placeholder="Device model">${deviceModelDatalistHtml("device-model-options")}</div>
            <div class="field"><label>Asset</label><select data-field="assetId">${assetOptionsHtml("", deviceSite)}</select></div>
          </div>
          ${siteField}
          <div data-primary-network-fields>
            <div class="two-col">
              <div class="field"><label>VLAN / CIDR subnet</label><select data-field="networkId">${networkOptionsHtml(networkId, deviceSite)}</select></div>
            </div>
            <div class="two-col">
              <div class="field"><label>IP</label><select data-field="ip">${deviceIpSelectOptionsHtml(networkId, "", "manual-device")}</select></div>
            </div>
          </div>
          <div class="two-col device-imsi-row" data-device-imsi-row hidden>
            ${deviceImsiSlotHtml("")}
          </div>
          <div id="device-interface-editor"></div>
          <div class="field"><label>Target firmware</label><input data-field="targetFirmware" readonly></div>`;
          })()}`
      })
    };
    const navButtons = document.querySelectorAll("[data-view-target]");
    const views = document.querySelectorAll(".view");
    const title = document.getElementById("page-title");
    const globalSiteFilter = document.getElementById("global-site");
    const globalSiteFilterShell = document.querySelector(".global-site-filter");
    const globalScopeIndicator = document.getElementById("global-scope-indicator");
    const scopeIndicator = document.getElementById("scope-indicator");
    const appShell = document.getElementById("app-shell");
    const mockAuthShell = document.getElementById("mock-auth-shell");
    const mockAuthForm = document.getElementById("mock-auth-form");
    const mockAuthSite = document.getElementById("mock-auth-site");
    const mockAuthRole = document.getElementById("mock-auth-role");
    const mockAuthNote = document.getElementById("mock-auth-note");
    const mockAuthSuperAdmin = document.getElementById("mock-auth-super-admin");
    const mockAuthAdminPanel = document.getElementById("mock-auth-admin-panel");
    const mockAuthAdminPassword = document.getElementById("mock-auth-admin-password");
    const mockAuthAdminError = document.getElementById("mock-auth-admin-error");
    const mockAuthAdminCancel = document.getElementById("mock-auth-admin-cancel");
    const mockAuthAdminConfirm = document.getElementById("mock-auth-admin-confirm");
    const sessionEndedShell = document.getElementById("session-ended-shell");
    const sessionEndedPlease = document.getElementById("session-ended-please");
    const switchUserLevel = document.getElementById("switch-user-level");
    const authStatus = document.getElementById("auth-status");
    const brandTitle = document.querySelector("#home-link .brand-title");
    const sidebarCollapse = document.getElementById("sidebar-collapse");
    const themeToggle = document.getElementById("theme-toggle");
    const appVersion = document.getElementById("app-version");
    const helpButton = document.getElementById("help-me-button");
    const helpMenu = document.getElementById("help-menu");
    const helpMenuClose = document.getElementById("help-menu-close");
    const helpMenuList = document.getElementById("help-menu-list");
    const helpTourLayer = document.getElementById("help-tour-layer");
    const helpTourBlocker = document.getElementById("help-tour-blocker");
    const helpTourHighlight = document.getElementById("help-tour-highlight");
    const helpTourBubble = document.getElementById("help-tour-bubble");
    const helpTourProgress = document.getElementById("help-tour-progress");
    const helpTourTitle = document.getElementById("help-tour-title");
    const helpTourText = document.getElementById("help-tour-text");
    const helpTourStep = document.getElementById("help-tour-step");
    const helpTourExit = document.getElementById("help-tour-exit");
    const storageKey = RAPTOR_IPAM_STORAGE_KEY;
    const themeStorageKey = "raptor-display-theme";
    const sidebarAutoCollapseMainMinWidth = 600;
    const sidebarAutoCollapseMaxWidthShare = 0.2;
    const vibeToggleThreshold = 10;
    const vibeToggleWindowMs = 5000;
    const versionDreamClickThreshold = 10;
    const versionDreamClickWindowMs = 5000;
    const versionDreamButtonDelayMs = 1000;
    const versionDreamImageSrc = "public/assets/V.jpg";
    const versionDreamImageFallbackSrc = "assets/V.jpg";
    const superAdminPassword = "PLEASE!";
    const MAGIC_WORD_LINES_BEFORE_GIF = 5;
    const MAGIC_WORD_LINES_AFTER_GIF = 25;
    const MAGIC_WORD_LINE_INTERVAL_MS = 500;
    const magicWordLine = "YOU DIDN'T SAY THE MAGIC WORD!";
    const magicWordGifSrc = "assets/magic-word.gif";
    const magicWordGifFallbackSrc = "public/assets/magic-word.gif";
    let vibeToggleTimes = [];
    let versionDreamClickTimes = [];
    let versionDreamState = null;
    const exportSchema = RAPTOR_IPAM_SCHEMA;
    const availableSites = ["Northstar Mine", "Meridian Mine"];
    const siteTlaLookup = {
      "Northstar Mine": "NSM",
      "Meridian Mine": "MRD"
    };
    const RAPTOR_APP_VERSION = "2.0005";
    document.querySelectorAll("[data-app-version]").forEach((element) => {
      element.textContent = `v ${RAPTOR_APP_VERSION}`;
    });
    const tenantNameLookup = {
      FMS: "Fleet Management Systems",
      PCS: "Processing Control Systems",
      NPI: "Non-Process Infrastructure",
      LTE: "LTE Core Services",
      EnergyOPS: "Energy Operations",
      OTX: "Operational Technology Experience"
    };
    const roleLabels = {
      readOnly: "Read Only",
      technologyTechnician: "Technology Technician",
      technologySpecialist: "Technology Specialist",
      technologySuperAdmin: "Technology Super Admin"
    };
    const roleAliases = {
      "read only": "readOnly",
      "readonly": "readOnly",
      "user": "technologyTechnician",
      "technology technician": "technologyTechnician",
      "technologytechnician": "technologyTechnician",
      "network administrator": "technologySpecialist",
      "technology specialist": "technologySpecialist",
      "technologyspecialist": "technologySpecialist",
      "raptor administrator": "technologySuperAdmin",
      "super admin": "technologySuperAdmin",
      "superadmin": "technologySuperAdmin",
      "technology super admin": "technologySuperAdmin",
      "technologysuperadmin": "technologySuperAdmin"
    };
    const roleRank = {
      readOnly: 0,
      technologyTechnician: 1,
      technologySpecialist: 2,
      technologySuperAdmin: 3
    };
    const manageTabRoles = {
      sites: "technologySuperAdmin",
      tenants: "technologySpecialist",
      vrfs: "technologySpecialist",
      networks: "technologySpecialist",
      assets: "technologySuperAdmin",
      devices: "technologySuperAdmin",
      firmware: "technologySuperAdmin",
      roles: "technologySuperAdmin"
    };
    const manageTabTitles = {
      sites: "Sites",
      tenants: "Tenants",
      vrfs: "VRF",
      networks: "Networks",
      assets: "Asset Templates",
      devices: "Device Templates",
      firmware: "Firmware Targets",
      roles: "RBAC"
    };
    const authModes = {
      MOCK: "mock",
      ENTRA: "entra"
    };
    const mockAuthStorageKey = "raptor-mock-auth-v1";
    const mockAuthRoles = {
      READ_ONLY: "read_only",
      TECHNOLOGY_TECHNICIAN: "technology_technician",
      TECHNOLOGY_SPECIALIST: "technology_specialist",
      SUPER_ADMIN: "super_admin"
    };
    const mockAuthRoleOptions = [
      { value: mockAuthRoles.READ_ONLY, label: "Read Only" },
      { value: mockAuthRoles.TECHNOLOGY_TECHNICIAN, label: "Technology Technician" },
      { value: mockAuthRoles.TECHNOLOGY_SPECIALIST, label: "Technology Specialist" },
      { value: mockAuthRoles.SUPER_ADMIN, label: "Super Admin" }
    ];
    const mockAuthSelectableRoleOptions = mockAuthRoleOptions.filter((role) => role.value !== mockAuthRoles.SUPER_ADMIN);
    const authRoleToRaptorRole = {
      [mockAuthRoles.READ_ONLY]: "readOnly",
      [mockAuthRoles.TECHNOLOGY_TECHNICIAN]: "technologyTechnician",
      [mockAuthRoles.TECHNOLOGY_SPECIALIST]: "technologySpecialist",
      [mockAuthRoles.SUPER_ADMIN]: "technologySuperAdmin"
    };
    const raptorRoleToAuthRole = Object.fromEntries(
      Object.entries(authRoleToRaptorRole).map(([authRole, raptorRole]) => [raptorRole, authRole])
    );

    function rbacSlug(value) {
      return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    }

    function roleGroupSuffix(roleId) {
      return {
        readOnly: "ReadOnly",
        technologyTechnician: "Technology-Technician",
        technologySpecialist: "Technology-Specialist",
        technologySuperAdmin: "Technology-Super-Admin"
      }[normaliseRole(roleId)] || "Technology-Technician";
    }

    function roleContextSlug(roleId) {
      return {
        readOnly: "readonly",
        technologyTechnician: "technician",
        technologySpecialist: "specialist",
        technologySuperAdmin: "super-admin"
      }[normaliseRole(roleId)] || "technician";
    }

    function siteTlaStatic(site) {
      return siteTlaLookup[site] || String(site || "ALL").slice(0, 3).toUpperCase();
    }

    function rbacGroupName(roleId, site = "") {
      const roleSuffix = roleGroupSuffix(roleId);
      if (!site || site === "All Sites" || site === "*") return `RAPTOR-ALL-${roleSuffix}`;
      return `RAPTOR-${siteTlaStatic(site)}-${roleSuffix}`;
    }

    function rbacMappingId(roleId, site = "") {
      const rolePart = rbacSlug(roleGroupSuffix(roleId));
      if (!site || site === "All Sites" || site === "*") return `rbac-all-${rolePart}`;
      return `rbac-${siteTlaStatic(site).toLowerCase()}-${rolePart}`;
    }

    function rbacContextId(roleId, site = "") {
      const rolePart = roleContextSlug(roleId);
      if (normaliseRole(roleId) === "technologySuperAdmin" || !site || site === "All Sites" || site === "*") return "mock-super-admin";
      return `mock-${rolePart}-${rbacSlug(site)}`;
    }

    function defaultRbacContexts() {
      const siteRoles = ["readOnly", "technologyTechnician", "technologySpecialist"];
      const contexts = availableSites.flatMap((site) => siteRoles.map((roleId) => ({
        id: rbacContextId(roleId, site),
        displayName: `${roleLabel(roleId)} pilot user - ${site}`,
        roleId,
        sites: [site],
        defaultSite: site,
        groups: [rbacGroupName(roleId, site)]
      })));
      contexts.push({
        id: "mock-super-admin",
        displayName: "Technology Super Admin pilot user",
        roleId: "technologySuperAdmin",
        sites: ["*"],
        defaultSite: "",
        groups: [rbacGroupName("technologySuperAdmin", "All Sites")]
      });
      return contexts;
    }

    function defaultRbacMappings() {
      const siteRoles = ["readOnly", "technologyTechnician", "technologySpecialist"];
      const mappings = availableSites.flatMap((site) => siteRoles.map((roleId) => ({
        id: rbacMappingId(roleId, site),
        scope: site,
        scopeLabel: site,
        sites: [site],
        defaultSite: site,
        roleId,
        groupName: rbacGroupName(roleId, site),
        groupObjectId: "TBC",
        authSource: "AD / Entra ID",
        status: "Planned"
      })));
      mappings.push({
        id: rbacMappingId("technologySuperAdmin", "All Sites"),
        scope: "All Sites",
        scopeLabel: "All Sites",
        sites: ["*"],
        defaultSite: "",
        roleId: "technologySuperAdmin",
        groupName: rbacGroupName("technologySuperAdmin", "All Sites"),
        groupObjectId: "TBC",
        authSource: "AD / Entra ID",
        status: "Planned"
      });
      return mappings;
    }

    const defaultRbac = {
      pilotSiteRolesSeeded: true,
      pilotSiteRolesVersion: 2,
      scopePolicy: {
        superAdminRoleId: "technologySuperAdmin",
        siteScopedRoleIds: ["readOnly", "technologyTechnician", "technologySpecialist"],
        lockedSiteFallback: "Northstar Mine",
        showGlobalSiteFilterForRoles: ["technologySuperAdmin"]
      },
      mockUserContexts: defaultRbacContexts(),
      mappings: defaultRbacMappings(),
      permissionMatrix: {
        readOnly: {
          ipam: { view: true },
          assets: { view: true },
          devices: { view: true },
          changeLog: { view: false },
          manage: { view: false }
        },
        technologyTechnician: {
          ipam: { view: true, assignIp: true },
          assets: { view: true, create: true, edit: true },
          devices: { view: true, create: true, edit: true },
          changeLog: { view: true },
          manage: { view: false }
        },
        technologySpecialist: {
          ipam: { view: true, assignIp: true, importExport: true },
          assets: { view: true, create: true, edit: true },
          devices: { view: true, create: true, edit: true },
          changeLog: { view: true },
          manage: { view: true, networks: true, tenants: true, vrfs: true }
        },
        technologySuperAdmin: {
          ipam: { view: true, assignIp: true, importExport: true },
          assets: { view: true, create: true, edit: true, bulkEdit: true },
          devices: { view: true, create: true, edit: true, bulkEdit: true },
          changeLog: { view: true },
          manage: { view: true, networks: true, tenants: true, vrfs: true, templates: true, firmware: true, rbac: true, sites: true }
        }
      }
    };

    const defaultState = {
          "sites": [
                {
                      "id": "site-northstar-mine",
                      "name": "Northstar Mine",
                      "tla": "NSM",
                      "description": "Fictional designer review site."
                },
                {
                      "id": "site-meridian-mine",
                      "name": "Meridian Mine",
                      "tla": "MRD",
                      "description": "Fictional designer review site."
                }
          ],
          "tenants": [
                {
                      "id": "tenant-fms",
                      "displayName": "Fleet Management Systems",
                      "name": "FMS",
                      "description": "Mock fleet management tenant."
                },
                {
                      "id": "tenant-lte",
                      "displayName": "LTE Services",
                      "name": "LTE",
                      "description": "Mock LTE tenant for IMSI examples."
                }
          ],
          "vrfs": [
                {
                      "id": "vrf-nsm-fms-support",
                      "name": "nsm_fms_support",
                      "site": "Northstar Mine",
                      "description": "Mock FMS support routing domain."
                },
                {
                      "id": "vrf-nsm-lte-access",
                      "name": "nsm_lte_access",
                      "site": "Northstar Mine",
                      "description": "Mock LTE access routing domain."
                },
                {
                      "id": "vrf-mrd-fms-support",
                      "name": "mrd_fms_support",
                      "site": "Meridian Mine",
                      "description": "Mock FMS support routing domain."
                },
                {
                      "id": "vrf-mrd-lte-access",
                      "name": "mrd_lte_access",
                      "site": "Meridian Mine",
                      "description": "Mock LTE access routing domain."
                }
          ],
          "networks": [
                {
                      "id": "net-nsm-fms",
                      "site": "Northstar Mine",
                      "tenant": "FMS",
                      "vrf": "nsm_fms_support",
                      "network": "10.50.10.0",
                      "subnet": "/24",
                      "gateway": "10.50.10.1",
                      "broadcast": "10.50.10.255",
                      "vlan": "1010",
                      "vlanName": "NSM-FMS-Management",
                      "function": "Fleet management",
                      "util": 42,
                      "apn": ""
                },
                {
                      "id": "net-nsm-lte",
                      "site": "Northstar Mine",
                      "tenant": "LTE",
                      "vrf": "nsm_lte_access",
                      "network": "10.50.20.0",
                      "subnet": "/24",
                      "gateway": "10.50.20.1",
                      "broadcast": "10.50.20.255",
                      "vlan": "1020",
                      "vlanName": "NSM-LTE-Access",
                      "function": "LTE access",
                      "util": 58,
                      "apn": "nsm.lte.demo"
                },
                {
                      "id": "net-mrd-fms",
                      "site": "Meridian Mine",
                      "tenant": "FMS",
                      "vrf": "mrd_fms_support",
                      "network": "10.60.10.0",
                      "subnet": "/24",
                      "gateway": "10.60.10.1",
                      "broadcast": "10.60.10.255",
                      "vlan": "2010",
                      "vlanName": "MRD-FMS-Management",
                      "function": "Fleet management",
                      "util": 34,
                      "apn": ""
                },
                {
                      "id": "net-mrd-lte",
                      "site": "Meridian Mine",
                      "tenant": "LTE",
                      "vrf": "mrd_lte_access",
                      "network": "10.60.20.0",
                      "subnet": "/24",
                      "gateway": "10.60.20.1",
                      "broadcast": "10.60.20.255",
                      "vlan": "2020",
                      "vlanName": "MRD-LTE-Access",
                      "function": "LTE access",
                      "util": 49,
                      "apn": "mrd.lte.demo"
                }
          ],
          "assets": [
                {
                      "id": "asset-nsm-haul-001",
                      "name": "NSM-HAUL-001",
                      "site": "Northstar Mine",
                      "type": "Haul Truck",
                      "model": "Designer Demo",
                      "templateId": "asset-template-haul-truck-demo",
                      "tenancies": [
                            "FMS",
                            "LTE"
                      ],
                      "networkId": "net-nsm-fms",
                      "status": "Active"
                },
                {
                      "id": "asset-nsm-tower-002",
                      "name": "NSM-TOWER-002",
                      "site": "Northstar Mine",
                      "type": "Comms Tower",
                      "model": "Designer Demo",
                      "templateId": "asset-template-comms-tower-demo",
                      "tenancies": [
                            "FMS",
                            "LTE"
                      ],
                      "networkId": "net-nsm-lte",
                      "status": "Active"
                },
                {
                      "id": "asset-mrd-haul-001",
                      "name": "MRD-HAUL-001",
                      "site": "Meridian Mine",
                      "type": "Haul Truck",
                      "model": "Designer Demo",
                      "templateId": "asset-template-haul-truck-demo",
                      "tenancies": [
                            "FMS",
                            "LTE"
                      ],
                      "networkId": "net-mrd-fms",
                      "status": "Active"
                },
                {
                      "id": "asset-mrd-tower-002",
                      "name": "MRD-TOWER-002",
                      "site": "Meridian Mine",
                      "type": "Comms Tower",
                      "model": "Designer Demo",
                      "templateId": "asset-template-comms-tower-demo",
                      "tenancies": [
                            "FMS",
                            "LTE"
                      ],
                      "networkId": "net-mrd-lte",
                      "status": "Active"
                }
          ],
          "assetTemplates": [
                {
                      "id": "asset-template-haul-truck-demo",
                      "asset": "Haul Truck",
                      "model": "Designer Demo",
                      "acronym": "DT",
                      "siteDeployments": null,
                      "defaultDevices": [
                            {
                                  "deviceTemplateId": "device-template-workgroup-bridge",
                                  "vlan": ""
                            },
                            {
                                  "deviceTemplateId": "device-template-layer-2-switch",
                                  "vlan": ""
                            },
                            {
                                  "deviceTemplateId": "device-template-avi-radio",
                                  "vlan": ""
                            },
                            {
                                  "deviceTemplateId": "device-template-telemetry",
                                  "vlan": ""
                            }
                      ],
                      "flagTemplateMismatchViolation": true
                },
                {
                      "id": "asset-template-comms-tower-demo",
                      "asset": "Comms Tower",
                      "model": "Designer Demo",
                      "acronym": "TWR",
                      "siteDeployments": null,
                      "defaultDevices": [
                            {
                                  "deviceTemplateId": "device-template-workgroup-bridge",
                                  "vlan": ""
                            },
                            {
                                  "deviceTemplateId": "device-template-layer-2-switch",
                                  "vlan": ""
                            },
                            {
                                  "deviceTemplateId": "device-template-avi-radio",
                                  "vlan": ""
                            },
                            {
                                  "deviceTemplateId": "device-template-telemetry",
                                  "vlan": ""
                            }
                      ],
                      "flagTemplateMismatchViolation": true
                }
          ],
          "devices": [
                {
                      "id": "dev-nsm-haul-001-wgb",
                      "name": "NSM-HAUL-001-WGB-10",
                      "deviceTemplateId": "device-template-workgroup-bridge",
                      "equipment": "Workgroup Bridge",
                      "deviceModel": "",
                      "assetId": "asset-nsm-haul-001",
                      "site": "Northstar Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.50.10.10",
                      "networkId": "net-nsm-fms",
                      "vlan": "1010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-nsm-haul-001-swi",
                      "name": "NSM-HAUL-001-SWI-11",
                      "deviceTemplateId": "device-template-layer-2-switch",
                      "equipment": "Layer 2 Switch",
                      "deviceModel": "",
                      "assetId": "asset-nsm-haul-001",
                      "site": "Northstar Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.50.10.11",
                      "networkId": "net-nsm-fms",
                      "vlan": "1010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-nsm-haul-001-avi",
                      "name": "NSM-HAUL-001-AVI-30",
                      "deviceTemplateId": "device-template-avi-radio",
                      "equipment": "AVI Radio",
                      "deviceModel": "",
                      "assetId": "asset-nsm-haul-001",
                      "site": "Northstar Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.50.20.30",
                      "networkId": "net-nsm-lte",
                      "vlan": "1020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "505510500000101",
                      "interfaces": [
                            {
                                  "name": "br-fm2300",
                                  "networkId": "net-nsm-fms",
                                  "ip": "10.50.10.30",
                                  "tenant": "FMS"
                            },
                            {
                                  "name": "mob1p1_1",
                                  "networkId": "net-nsm-lte",
                                  "ip": "10.50.20.30",
                                  "tenant": "LTE"
                            }
                      ]
                },
                {
                      "id": "dev-nsm-haul-001-tel",
                      "name": "NSM-HAUL-001-TEL-31",
                      "deviceTemplateId": "device-template-telemetry",
                      "equipment": "Telemetry Unit",
                      "deviceModel": "",
                      "assetId": "asset-nsm-haul-001",
                      "site": "Northstar Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.50.20.31",
                      "networkId": "net-nsm-lte",
                      "vlan": "1020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-nsm-tower-002-wgb",
                      "name": "NSM-TOWER-002-WGB-20",
                      "deviceTemplateId": "device-template-workgroup-bridge",
                      "equipment": "Workgroup Bridge",
                      "deviceModel": "",
                      "assetId": "asset-nsm-tower-002",
                      "site": "Northstar Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.50.10.20",
                      "networkId": "net-nsm-fms",
                      "vlan": "1010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-nsm-tower-002-swi",
                      "name": "NSM-TOWER-002-SWI-21",
                      "deviceTemplateId": "device-template-layer-2-switch",
                      "equipment": "Layer 2 Switch",
                      "deviceModel": "",
                      "assetId": "asset-nsm-tower-002",
                      "site": "Northstar Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.50.10.21",
                      "networkId": "net-nsm-fms",
                      "vlan": "1010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-nsm-tower-002-avi",
                      "name": "NSM-TOWER-002-AVI-01",
                      "deviceTemplateId": "device-template-avi-radio",
                      "equipment": "AVI Radio",
                      "deviceModel": "",
                      "assetId": "asset-nsm-tower-002",
                      "site": "Northstar Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.50.20.1",
                      "networkId": "net-nsm-lte",
                      "vlan": "1020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "505510500000102",
                      "interfaces": [
                            {
                                  "name": "br-fm2300",
                                  "networkId": "net-nsm-fms",
                                  "ip": "10.50.10.40",
                                  "tenant": "FMS"
                            },
                            {
                                  "name": "mob1p1_1",
                                  "networkId": "net-nsm-lte",
                                  "ip": "10.50.20.1",
                                  "tenant": "LTE"
                            }
                      ]
                },
                {
                      "id": "dev-nsm-tower-002-tel",
                      "name": "NSM-TOWER-002-TEL-41",
                      "deviceTemplateId": "device-template-telemetry",
                      "equipment": "Telemetry Unit",
                      "deviceModel": "",
                      "assetId": "asset-nsm-tower-002",
                      "site": "Northstar Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.50.20.41",
                      "networkId": "net-nsm-lte",
                      "vlan": "1020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-mrd-haul-001-wgb",
                      "name": "MRD-HAUL-001-WGB-99",
                      "deviceTemplateId": "device-template-workgroup-bridge",
                      "equipment": "Workgroup Bridge",
                      "deviceModel": "",
                      "assetId": "asset-mrd-haul-001",
                      "site": "Meridian Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.60.99.10",
                      "networkId": "net-mrd-fms",
                      "vlan": "2010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-mrd-haul-001-swi",
                      "name": "MRD-HAUL-001-SWI-11",
                      "deviceTemplateId": "device-template-layer-2-switch",
                      "equipment": "Layer 2 Switch",
                      "deviceModel": "",
                      "assetId": "asset-mrd-haul-001",
                      "site": "Meridian Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.60.10.11",
                      "networkId": "net-mrd-fms",
                      "vlan": "2010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-mrd-haul-001-avi",
                      "name": "MRD-HAUL-001-AVI-30",
                      "deviceTemplateId": "device-template-avi-radio",
                      "equipment": "AVI Radio",
                      "deviceModel": "",
                      "assetId": "asset-mrd-haul-001",
                      "site": "Meridian Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.60.20.30",
                      "networkId": "net-mrd-lte",
                      "vlan": "2020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "505510500000201",
                      "interfaces": [
                            {
                                  "name": "br-fm2300",
                                  "networkId": "net-mrd-fms",
                                  "ip": "10.60.10.30",
                                  "tenant": "FMS"
                            },
                            {
                                  "name": "mob1p1_1",
                                  "networkId": "net-mrd-lte",
                                  "ip": "10.60.20.30",
                                  "tenant": "LTE"
                            }
                      ]
                },
                {
                      "id": "dev-mrd-haul-001-tel",
                      "name": "MRD-HAUL-001-TEL-31",
                      "deviceTemplateId": "device-template-telemetry",
                      "equipment": "Telemetry Unit",
                      "deviceModel": "",
                      "assetId": "asset-mrd-haul-001",
                      "site": "Meridian Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.60.20.31",
                      "networkId": "net-mrd-lte",
                      "vlan": "2020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-mrd-tower-002-wgb",
                      "name": "MRD-TOWER-002-WGB-20",
                      "deviceTemplateId": "device-template-workgroup-bridge",
                      "equipment": "Workgroup Bridge",
                      "deviceModel": "",
                      "assetId": "asset-mrd-tower-002",
                      "site": "Meridian Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.60.10.20",
                      "networkId": "net-mrd-fms",
                      "vlan": "2010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-mrd-tower-002-swi",
                      "name": "MRD-TOWER-002-SWI-21",
                      "deviceTemplateId": "device-template-layer-2-switch",
                      "equipment": "Layer 2 Switch",
                      "deviceModel": "",
                      "assetId": "asset-mrd-tower-002",
                      "site": "Meridian Mine",
                      "tenant": "FMS",
                      "function": "FMS",
                      "ip": "10.60.10.21",
                      "networkId": "net-mrd-fms",
                      "vlan": "2010",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                },
                {
                      "id": "dev-mrd-tower-002-avi",
                      "name": "MRD-TOWER-002-AVI-40",
                      "deviceTemplateId": "device-template-avi-radio",
                      "equipment": "AVI Radio",
                      "deviceModel": "",
                      "assetId": "asset-mrd-tower-002",
                      "site": "Meridian Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.60.20.40",
                      "networkId": "net-mrd-lte",
                      "vlan": "2020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "505510500000202",
                      "interfaces": [
                            {
                                  "name": "br-fm2300",
                                  "networkId": "net-mrd-fms",
                                  "ip": "10.60.10.40",
                                  "tenant": "FMS"
                            },
                            {
                                  "name": "mob1p1_1",
                                  "networkId": "net-mrd-lte",
                                  "ip": "10.60.20.40",
                                  "tenant": "LTE"
                            }
                      ]
                },
                {
                      "id": "dev-mrd-tower-002-tel",
                      "name": "MRD-TOWER-002-TEL-41",
                      "deviceTemplateId": "device-template-telemetry",
                      "equipment": "Telemetry Unit",
                      "deviceModel": "",
                      "assetId": "asset-mrd-tower-002",
                      "site": "Meridian Mine",
                      "tenant": "LTE",
                      "function": "LTE",
                      "ip": "10.60.20.41",
                      "networkId": "net-mrd-lte",
                      "vlan": "2020",
                      "orphan": false,
                      "firmware": "Target",
                      "imsi": "",
                      "interfaces": []
                }
          ],
          "deviceTemplates": [
                {
                      "id": "device-template-workgroup-bridge",
                      "name": "Workgroup Bridge",
                      "tla": "WGB",
                      "naming": "{{siteTla}}-{{asset}}-WGB-{{ipLastOctet}}",
                      "description": "Mock wireless bridge template.",
                      "requiresImsi": false,
                      "siteDeployments": null,
                      "interfaces": [
                            {
                                  "name": "Management",
                                  "vlan": "",
                                  "description": "Management interface"
                            }
                      ]
                },
                {
                      "id": "device-template-layer-2-switch",
                      "name": "Layer 2 Switch",
                      "tla": "SWI",
                      "naming": "{{siteTla}}-{{asset}}-SWI-{{ipLastOctet}}",
                      "description": "Mock switching template.",
                      "requiresImsi": false,
                      "siteDeployments": null,
                      "interfaces": [
                            {
                                  "name": "Management",
                                  "vlan": "",
                                  "description": "Switch management interface"
                            }
                      ]
                },
                {
                      "id": "device-template-avi-radio",
                      "name": "AVI Radio",
                      "tla": "AVI",
                      "naming": "{{siteTla}}-{{asset}}-AVI-{{ipLastOctet}}",
                      "description": "Mock LTE/WiFi radio template.",
                      "requiresImsi": true,
                      "siteDeployments": null,
                      "interfaces": [
                            {
                                  "name": "br-fm2300",
                                  "vlan": "",
                                  "description": "Bridge interface"
                            },
                            {
                                  "name": "mob1p1_1",
                                  "vlan": "",
                                  "description": "LTE interface"
                            }
                      ]
                },
                {
                      "id": "device-template-telemetry",
                      "name": "Telemetry Unit",
                      "tla": "TEL",
                      "naming": "{{siteTla}}-{{asset}}-TEL-{{ipLastOctet}}",
                      "description": "Mock telemetry endpoint.",
                      "requiresImsi": false,
                      "siteDeployments": null,
                      "interfaces": [
                            {
                                  "name": "Telemetry",
                                  "vlan": "",
                                  "description": "Telemetry interface"
                            }
                      ]
                }
          ],
          "firmwareTargets": [
                {
                      "id": "firmware-workgroup-bridge",
                      "equipment": "Workgroup Bridge",
                      "version": "1.0-demo",
                      "sites": "All Sites"
                },
                {
                      "id": "firmware-layer-2-switch",
                      "equipment": "Layer 2 Switch",
                      "version": "2.0-demo",
                      "sites": "All Sites"
                },
                {
                      "id": "firmware-avi-radio",
                      "equipment": "AVI Radio",
                      "version": "3.0-demo",
                      "sites": "LTE sites"
                },
                {
                      "id": "firmware-telemetry",
                      "equipment": "Telemetry Unit",
                      "version": "1.5-demo",
                      "sites": "All Sites"
                }
          ],
          "reservations": [],
          "changeLog": [
                {
                      "id": "change-demo-seed",
                      "at": "2026-06-02T06:32:30.240Z",
                      "area": "Manage",
                      "change": "Loaded sanitized designer review dataset",
                      "user": "Designer Demo",
                      "site": "All Sites"
                }
          ],
          "rbac": {
                "pilotSiteRolesSeeded": true,
                "pilotSiteRolesVersion": 2,
                "scopePolicy": {
                      "superAdminRoleId": "technologySuperAdmin",
                      "siteScopedRoleIds": [
                            "readOnly",
                            "technologyTechnician",
                            "technologySpecialist"
                      ],
                      "lockedSiteFallback": "Northstar Mine",
                      "showGlobalSiteFilterForRoles": [
                            "technologySuperAdmin"
                      ]
                },
                "mockUserContexts": [
                      {
                            "id": "mock-readonly-nsm",
                            "displayName": "readOnly demo user - Northstar Mine",
                            "roleId": "readOnly",
                            "sites": [
                                  "Northstar Mine"
                            ],
                            "defaultSite": "Northstar Mine",
                            "groups": [
                                  "RAPTOR-NSM-READONLY"
                            ]
                      },
                      {
                            "id": "mock-technician-nsm",
                            "displayName": "Technology Technician demo user - Northstar Mine",
                            "roleId": "technologyTechnician",
                            "sites": [
                                  "Northstar Mine"
                            ],
                            "defaultSite": "Northstar Mine",
                            "groups": [
                                  "RAPTOR-NSM-TECHNICIAN"
                            ]
                      },
                      {
                            "id": "mock-specialist-nsm",
                            "displayName": "Technology Specialist demo user - Northstar Mine",
                            "roleId": "technologySpecialist",
                            "sites": [
                                  "Northstar Mine"
                            ],
                            "defaultSite": "Northstar Mine",
                            "groups": [
                                  "RAPTOR-NSM-SPECIALIST"
                            ]
                      },
                      {
                            "id": "mock-readonly-mrd",
                            "displayName": "readOnly demo user - Meridian Mine",
                            "roleId": "readOnly",
                            "sites": [
                                  "Meridian Mine"
                            ],
                            "defaultSite": "Meridian Mine",
                            "groups": [
                                  "RAPTOR-MRD-READONLY"
                            ]
                      },
                      {
                            "id": "mock-technician-mrd",
                            "displayName": "Technology Technician demo user - Meridian Mine",
                            "roleId": "technologyTechnician",
                            "sites": [
                                  "Meridian Mine"
                            ],
                            "defaultSite": "Meridian Mine",
                            "groups": [
                                  "RAPTOR-MRD-TECHNICIAN"
                            ]
                      },
                      {
                            "id": "mock-specialist-mrd",
                            "displayName": "Technology Specialist demo user - Meridian Mine",
                            "roleId": "technologySpecialist",
                            "sites": [
                                  "Meridian Mine"
                            ],
                            "defaultSite": "Meridian Mine",
                            "groups": [
                                  "RAPTOR-MRD-SPECIALIST"
                            ]
                      },
                      {
                            "id": "mock-super-admin",
                            "displayName": "Technology Super Admin demo user",
                            "roleId": "technologySuperAdmin",
                            "sites": [
                                  "*"
                            ],
                            "defaultSite": "",
                            "groups": [
                                  "RAPTOR-ALL-SUPER-ADMIN"
                            ]
                      }
                ],
                "mappings": [
                      {
                            "id": "rbac-nsm-readonly",
                            "scope": "Northstar Mine",
                            "scopeLabel": "Northstar Mine",
                            "sites": [
                                  "Northstar Mine"
                            ],
                            "defaultSite": "Northstar Mine",
                            "roleId": "readOnly",
                            "groupName": "RAPTOR-NSM-READONLY",
                            "groupObjectId": "DESIGNER-DEMO",
                            "authSource": "Mock review data",
                            "status": "Demo"
                      },
                      {
                            "id": "rbac-nsm-technician",
                            "scope": "Northstar Mine",
                            "scopeLabel": "Northstar Mine",
                            "sites": [
                                  "Northstar Mine"
                            ],
                            "defaultSite": "Northstar Mine",
                            "roleId": "technologyTechnician",
                            "groupName": "RAPTOR-NSM-TECHNICIAN",
                            "groupObjectId": "DESIGNER-DEMO",
                            "authSource": "Mock review data",
                            "status": "Demo"
                      },
                      {
                            "id": "rbac-nsm-specialist",
                            "scope": "Northstar Mine",
                            "scopeLabel": "Northstar Mine",
                            "sites": [
                                  "Northstar Mine"
                            ],
                            "defaultSite": "Northstar Mine",
                            "roleId": "technologySpecialist",
                            "groupName": "RAPTOR-NSM-SPECIALIST",
                            "groupObjectId": "DESIGNER-DEMO",
                            "authSource": "Mock review data",
                            "status": "Demo"
                      },
                      {
                            "id": "rbac-mrd-readonly",
                            "scope": "Meridian Mine",
                            "scopeLabel": "Meridian Mine",
                            "sites": [
                                  "Meridian Mine"
                            ],
                            "defaultSite": "Meridian Mine",
                            "roleId": "readOnly",
                            "groupName": "RAPTOR-MRD-READONLY",
                            "groupObjectId": "DESIGNER-DEMO",
                            "authSource": "Mock review data",
                            "status": "Demo"
                      },
                      {
                            "id": "rbac-mrd-technician",
                            "scope": "Meridian Mine",
                            "scopeLabel": "Meridian Mine",
                            "sites": [
                                  "Meridian Mine"
                            ],
                            "defaultSite": "Meridian Mine",
                            "roleId": "technologyTechnician",
                            "groupName": "RAPTOR-MRD-TECHNICIAN",
                            "groupObjectId": "DESIGNER-DEMO",
                            "authSource": "Mock review data",
                            "status": "Demo"
                      },
                      {
                            "id": "rbac-mrd-specialist",
                            "scope": "Meridian Mine",
                            "scopeLabel": "Meridian Mine",
                            "sites": [
                                  "Meridian Mine"
                            ],
                            "defaultSite": "Meridian Mine",
                            "roleId": "technologySpecialist",
                            "groupName": "RAPTOR-MRD-SPECIALIST",
                            "groupObjectId": "DESIGNER-DEMO",
                            "authSource": "Mock review data",
                            "status": "Demo"
                      },
                      {
                            "id": "rbac-all-super-admin",
                            "scope": "All Sites",
                            "scopeLabel": "All Sites",
                            "sites": [
                                  "*"
                            ],
                            "defaultSite": "",
                            "roleId": "technologySuperAdmin",
                            "groupName": "RAPTOR-ALL-SUPER-ADMIN",
                            "groupObjectId": "DESIGNER-DEMO",
                            "authSource": "Mock review data",
                            "status": "Demo"
                      }
                ],
                "permissionMatrix": {}
          },
          "repositorySummary": {
                "totals": {
                      "networks": 4,
                      "assets": 4,
                      "devices": 16,
                      "vrfs": 4,
                      "changeLog": 1,
                      "highUtilisationNetworks": 0,
                      "changes24h": 1,
                      "changes7d": 1
                },
                "bySite": {
                      "Northstar Mine": {
                            "networks": 2,
                            "assets": 2,
                            "devices": 8,
                            "vrfs": 2,
                            "changeLog": 1,
                            "highUtilisationNetworks": 0,
                            "changes24h": 1,
                            "changes7d": 1
                      },
                      "Meridian Mine": {
                            "networks": 2,
                            "assets": 2,
                            "devices": 8,
                            "vrfs": 2,
                            "changeLog": 1,
                            "highUtilisationNetworks": 0,
                            "changes24h": 1,
                            "changes7d": 1
                      }
                }
          }
    };

    function freshDefaultState() {
      return JSON.parse(JSON.stringify(defaultState));
    }

    function normaliseRole(role = "technologyTechnician") {
      const raw = String(role || "technologyTechnician").trim();
      if (Object.prototype.hasOwnProperty.call(roleRank, raw)) return raw;
      const spaced = raw.toLowerCase().replace(/\s+/g, " ");
      const compact = spaced.replace(/[^a-z0-9]/g, "");
      return roleAliases[spaced] || roleAliases[compact] || "technologyTechnician";
    }

    function roleLabel(role) {
      return roleLabels[normaliseRole(role)] || roleLabels.technologyTechnician;
    }

    function roleOptionsHtml(selectedRole = "technologyTechnician") {
      const selected = normaliseRole(selectedRole);
      return Object.entries(roleLabels).map(([id, label]) => (
        `<option value="${escapeHtml(id)}" ${id === selected ? "selected" : ""}>${escapeHtml(label)}</option>`
      )).join("");
    }

    function normaliseAuthRole(role = mockAuthRoles.TECHNOLOGY_TECHNICIAN) {
      const raw = String(role || "").trim();
      if (Object.values(mockAuthRoles).includes(raw)) return raw;
      return raptorRoleToAuthRole[normaliseRole(raw)] || mockAuthRoles.TECHNOLOGY_TECHNICIAN;
    }

    function raptorRoleFromAuthRole(role = mockAuthRoles.TECHNOLOGY_TECHNICIAN) {
      return authRoleToRaptorRole[normaliseAuthRole(role)] || "technologyTechnician";
    }

    function authRoleLabel(role = mockAuthRoles.TECHNOLOGY_TECHNICIAN) {
      const normalisedRole = normaliseAuthRole(role);
      return mockAuthRoleOptions.find((option) => option.value === normalisedRole)?.label || "Technology Technician";
    }

    function defaultMockAuthState() {
      return {
        authMode: authModes.MOCK,
        isAuthenticated: false,
        selectedSite: "",
        displayName: "",
        username: "",
        roles: [],
        activeRole: ""
      };
    }

    function readMockAuthState() {
      try {
        if (typeof sessionStorage === "undefined") return defaultMockAuthState();
        const saved = sessionStorage.getItem(mockAuthStorageKey);
        if (!saved) return defaultMockAuthState();
        const parsed = JSON.parse(saved);
        const activeRole = normaliseAuthRole(parsed.activeRole || parsed.roles?.[0]);
        return {
          ...defaultMockAuthState(),
          ...parsed,
          authMode: parsed.authMode || authModes.MOCK,
          isAuthenticated: Boolean(parsed.isAuthenticated),
          selectedSite: String(parsed.selectedSite || ""),
          displayName: String(parsed.displayName || `${authRoleLabel(activeRole)} pilot user`),
          username: String(parsed.username || "pilot.user@mock.raptor.local"),
          roles: Array.isArray(parsed.roles) && parsed.roles.length ? parsed.roles.map(normaliseAuthRole) : [activeRole],
          activeRole
        };
      } catch {
        return defaultMockAuthState();
      }
    }

    function writeMockAuthState(state) {
      try {
        if (typeof sessionStorage === "undefined") return;
        if (!state?.isAuthenticated) {
          sessionStorage.removeItem(mockAuthStorageKey);
          return;
        }
        sessionStorage.setItem(mockAuthStorageKey, JSON.stringify(state));
      } catch {
        // Mock auth should not block the pilot UI if storage is unavailable.
      }
    }

    let mockAuthState = readMockAuthState();
    let mockAuthAdminFailureCount = 0;
    let magicWordTerminalState = null;

    const auth = {
      get isAuthenticated() {
        return Boolean(mockAuthState.isAuthenticated);
      },
      get selectedSite() {
        return mockAuthState.selectedSite || "";
      },
      get displayName() {
        return mockAuthState.displayName || "RAPTOR pilot user";
      },
      get username() {
        return mockAuthState.username || "pilot.user@mock.raptor.local";
      },
      get roles() {
        return [...(mockAuthState.roles || [])];
      },
      get activeRole() {
        return normaliseAuthRole(mockAuthState.activeRole || mockAuthState.roles?.[0]);
      },
      get isSuperAdmin() {
        return this.activeRole === mockAuthRoles.SUPER_ADMIN;
      },
      loginMock(site, role) {
        const activeRole = normaliseAuthRole(role);
        const selectedSite = String(site || "").trim();
        mockAuthState = {
          authMode: authModes.MOCK,
          isAuthenticated: true,
          selectedSite,
          displayName: `${authRoleLabel(activeRole)} pilot user`,
          username: "pilot.user@mock.raptor.local",
          roles: [activeRole],
          activeRole
        };
        writeMockAuthState(mockAuthState);
        return mockAuthState;
      },
      logout() {
        mockAuthState = defaultMockAuthState();
        writeMockAuthState(mockAuthState);
      },
      hasRole(role) {
        const requiredRole = raptorRoleFromAuthRole(role);
        const activeRole = raptorRoleFromAuthRole(this.activeRole);
        return (roleRank[activeRole] ?? 0) >= (roleRank[requiredRole] ?? 0);
      }
    };

    // Future Entra integration should map App Roles claims into this same auth state shape.
    window.raptorAuth = auth;

    function normaliseRbacContext(context = {}, index = 0) {
      const roleId = normaliseRole(context.roleId);
      const sites = Array.isArray(context.sites) ? context.sites : (context.site ? [context.site] : []);
      return {
        id: context.id || rbacContextId(roleId, context.defaultSite || sites.find((site) => site !== "*") || ""),
        displayName: context.displayName || `${roleLabel(roleId)} pilot user`,
        roleId,
        sites,
        defaultSite: context.defaultSite || sites.find((site) => site !== "*") || "",
        groups: Array.isArray(context.groups) ? context.groups : [],
        _order: index
      };
    }

    function normaliseRbacMapping(mapping = {}, index = 0) {
      const roleId = normaliseRole(mapping.roleId || mapping.role || mapping.raptorRole);
      const rawScope = mapping.scope || mapping.site || "All Sites";
      const scope = rawScope === "*" ? "All Sites" : rawScope;
      const sites = Array.isArray(mapping.sites)
        ? mapping.sites
        : (mapping.site ? [mapping.site] : (scope === "All Sites" ? ["*"] : [scope]));
      return {
        id: mapping.id || rbacMappingId(roleId, scope),
        scope,
        scopeLabel: mapping.scopeLabel || scope,
        sites,
        defaultSite: mapping.defaultSite || sites.find((site) => site !== "*") || "",
        roleId,
        groupName: mapping.groupName || mapping.group || mapping.adGroup || rbacGroupName(roleId, scope),
        groupObjectId: mapping.groupObjectId || mapping.objectId || "TBC",
        authSource: mapping.authSource || "AD / Entra ID",
        status: mapping.status || "Planned",
        _order: index
      };
    }

    function rbacContextFromMapping(mapping = {}) {
      const roleId = normaliseRole(mapping.roleId);
      const site = mapping.defaultSite || (Array.isArray(mapping.sites) ? mapping.sites.find((item) => item !== "*") : "") || "";
      const allSites = roleId === "technologySuperAdmin" || mapping.scope === "All Sites" || mapping.sites?.includes("*");
      const scopeSite = allSites ? "All Sites" : site;
      return {
        id: rbacContextId(roleId, scopeSite),
        displayName: `${roleLabel(roleId)} pilot user${allSites ? "" : ` - ${scopeSite}`}`,
        roleId,
        sites: allSites ? ["*"] : [scopeSite],
        defaultSite: allSites ? "" : scopeSite,
        groups: [mapping.groupName || rbacGroupName(roleId, scopeSite)].filter(Boolean)
      };
    }

    function ensureRbacContextsForMappings(rbac) {
      const contextById = new Map();
      (rbac.mappings || []).forEach((mapping) => {
        const context = rbacContextFromMapping(mapping);
        if (context.id) contextById.set(context.id, context);
      });
      if (![...contextById.values()].some((context) => context.roleId === "technologySuperAdmin")) {
        const superMapping = defaultRbac.mappings.find((mapping) => mapping.roleId === "technologySuperAdmin");
        const superContext = rbacContextFromMapping(superMapping);
        contextById.set(superContext.id, superContext);
      }
      const orderedSites = availableSites;
      rbac.mockUserContexts = [...contextById.values()].sort((a, b) => {
        const aAll = a.sites?.includes("*") ? 1 : 0;
        const bAll = b.sites?.includes("*") ? 1 : 0;
        if (aAll !== bAll) return aAll - bAll;
        const aSite = a.defaultSite || "zzzz";
        const bSite = b.defaultSite || "zzzz";
        const siteSort = orderedSites.indexOf(aSite) - orderedSites.indexOf(bSite);
        if (siteSort) return siteSort;
        return (roleRank[a.roleId] || 0) - (roleRank[b.roleId] || 0);
      });
      return rbac;
    }

    function normaliseRbac(rbac = {}) {
      const base = JSON.parse(JSON.stringify(defaultRbac));
      const scopePolicy = {
        ...base.scopePolicy,
        ...(rbac.scopePolicy || {})
      };
      const shouldSeedPilotRoles = rbac.pilotSiteRolesVersion !== base.pilotSiteRolesVersion;
      const rawMappings = Array.isArray(rbac.mappings) ? rbac.mappings : [];
      const mappingSource = rawMappings.length
        ? (shouldSeedPilotRoles ? mergeRecordDefaults(base.mappings, rawMappings) : rawMappings)
        : base.mappings;
      const rawContexts = Array.isArray(rbac.mockUserContexts) ? rbac.mockUserContexts : [];
      const contextSource = rawContexts.length
        ? (shouldSeedPilotRoles ? mergeRecordDefaults(base.mockUserContexts, rawContexts) : rawContexts)
        : base.mockUserContexts;
      const normalised = {
        pilotSiteRolesSeeded: true,
        pilotSiteRolesVersion: base.pilotSiteRolesVersion,
        scopePolicy,
        mockUserContexts: contextSource.map(normaliseRbacContext),
        mappings: mappingSource.map(normaliseRbacMapping),
        permissionMatrix: {
          ...base.permissionMatrix,
          ...(rbac.permissionMatrix || {})
        }
      };
      return ensureRbacContextsForMappings(normalised);
    }

    function vrfId(name) {
      return `vrf-${String(name || "default").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    }

    function sitesForVrf(name, networks = []) {
      const lookupName = String(name || "").toLowerCase();
      return [...new Set(networks
        .filter((network) => String(network.vrf || "").toLowerCase() === lookupName)
        .map((network) => network.site)
        .filter(Boolean))];
    }

    function siteForVrf(name, networks = []) {
      const sites = sitesForVrf(name, networks);
      return sites[0] || "";
    }

    function vrfsFromNetworks(networks = []) {
      return [...new Set(networks.map((network) => network.vrf).filter(Boolean))].map((name) => ({
        id: vrfId(name),
        name,
        site: siteForVrf(name, networks),
        description: "Derived from existing network records."
      }));
    }

    function mergeRecordDefaults(defaults = [], records = []) {
      const byId = new Map(defaults.map((record) => [record.id, { ...record }]));
      records.forEach((record) => {
        if (!record?.id) return;
        byId.set(record.id, { ...(byId.get(record.id) || {}), ...record });
      });
      return [...byId.values()];
    }

    const namingModes = ["inherited", "standardRule", "customPattern", "manualOnly"];
    const namingRules = [
      {
        id: "asset-standard",
        objectType: "asset",
        label: "Standard asset",
        pattern: "{{siteTla}}-{{assetType}}-{{sequence}}",
        description: "Site acronym, asset type, and the next available sequence number."
      },
      {
        id: "device-standard",
        objectType: "device",
        label: "Standard device",
        pattern: "{{siteTla}}-{{asset}}-{{deviceTla}}-{{ipLastOctet}}",
        description: "Site acronym, asset name, device acronym, and the IP host number."
      }
    ];
    const defaultNamingRuleIds = {
      asset: "asset-standard",
      device: "device-standard"
    };
    const defaultDeviceCustomNamingPattern = "{{siteTla}}-{{asset}}-{{deviceTla}}-{{ipLastOctet}}";
    const namingTokenPattern = /\{\{\s*([a-zA-Z0-9_]+(?::[0-9]+)?)\s*\}\}/g;

    function namingRuleById(id = "") {
      return namingRules.find((rule) => rule.id === id) || null;
    }

    function namingPatternTokens(pattern = "") {
      const tokens = new Set();
      String(pattern).replace(namingTokenPattern, (_, token) => {
        tokens.add(token);
        return "";
      });
      if (/\bSITE\b/i.test(pattern)) tokens.add("siteTla");
      if (/\bASSET\b/i.test(pattern)) tokens.add("asset");
      if (/\bVERSION\b|\bTLA\b|\bDEVICE_TLA\b/i.test(pattern)) tokens.add("deviceTla");
      if (/IP#/i.test(pattern)) tokens.add("ipLastOctet");
      if (/VLANx/i.test(pattern)) tokens.add("vlan");
      return [...tokens];
    }

    function normalisedNamingMode(value = "") {
      return namingModes.includes(value) ? value : "inherited";
    }

    function normaliseNamingTemplate(template = {}, objectType = "device") {
      const namingMode = normalisedNamingMode(template.namingMode);
      const namingRule = namingRuleById(template.namingRuleId);
      const legacyPattern = objectType === "device" && template.naming && namingPatternTokens(template.naming).length
        ? template.naming
        : "";
      const customNamingPattern = String(template.customNamingPattern || (namingMode === "customPattern" ? legacyPattern : "")).trim();
      const defaultPattern = namingRule?.pattern || namingRuleById(defaultNamingRuleIds[objectType])?.pattern || "";
      const namingTokens = Array.isArray(template.namingTokens) && template.namingTokens.length
        ? template.namingTokens
        : namingPatternTokens(customNamingPattern || defaultPattern);
      return {
        namingMode,
        namingRuleId: namingRule ? namingRule.id : String(template.namingRuleId || "").trim(),
        customNamingPattern,
        namingTokens,
        namingExample: template.namingExample || "",
        allowManualOverride: template.allowManualOverride !== false
      };
    }

    function normaliseAssetTemplate(template = {}) {
      const defaultDevices = Array.isArray(template.defaultDevices) ? template.defaultDevices : [];
      const rows = defaultDevices.map((item) => {
        if (typeof item === "string") return { deviceTemplateId: item, vlan: "", requiresImsi: false };
        return {
          deviceTemplateId: item.deviceTemplateId || item.id || "",
          vlan: item.vlan || "",
          requiresImsi: Boolean(item.requiresImsi || item.requiresIMSI || item.requiresSim || item.simRequired)
        };
      }).filter((item) => item.deviceTemplateId);
      return {
        ...template,
        ...normaliseNamingTemplate(template, "asset"),
        acronym: String(template.acronym || template.abbreviation || "").trim().toUpperCase(),
        siteDeployments: normaliseTemplateSiteDeployments(template),
        flagTemplateMismatchViolation: template.flagTemplateMismatchViolation !== false,
        defaultDevices: rows,
        devices: rows.length || Number(template.devices) || 0
      };
    }

    function deriveDeviceTla(name = "") {
      const uppercaseWords = String(name).match(/[A-Z0-9]+/g);
      const candidate = uppercaseWords?.[0] || String(name).split(/\s+/).map((word) => word[0] || "").join("");
      return (candidate || "DEV").replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "DEV";
    }

    function siteTla(site = "") {
      const siteRecord = appState?.sites?.find((item) => item.name === site);
      return siteRecord?.tla || siteTlaLookup[site] || String(site).split(/\s+/).map((word) => word[0] || "").join("").slice(0, 3).toUpperCase() || "SIT";
    }

    function templateSiteNames(state = appState) {
      const sites = state?.sites?.length ? state.sites.map((site) => site.name).filter(Boolean) : availableSites;
      return sortedUniqueValues(sites);
    }

    function normaliseTemplateSiteDeployments(template = {}) {
      const allSites = templateSiteNames();
      const hasSiteDeployments = Array.isArray(template.siteDeployments);
      const rawSites = hasSiteDeployments
        ? template.siteDeployments
        : Array.isArray(template.deployedSites)
          ? template.deployedSites
          : null;
      if (!rawSites) return null;
      if (!rawSites.length) return hasSiteDeployments ? [] : null;
      const siteLookup = new Map();
      allSites.forEach((site) => {
        siteLookup.set(site.toLowerCase(), site);
        siteLookup.set(siteTla(site).toLowerCase(), site);
      });
      const resolved = rawSites
        .map((site) => {
          const raw = String(site || "").trim();
          return raw ? siteLookup.get(raw.toLowerCase()) || raw : "";
        })
        .filter(Boolean);
      const uniqueSites = [...new Set(resolved)];
      if (!uniqueSites.length) return [];
      return allSites.length && uniqueSites.length >= allSites.length ? null : uniqueSites;
    }

    function templateDeploymentSiteNames(template = {}) {
      const deployments = normaliseTemplateSiteDeployments(template);
      return deployments === null ? templateSiteNames() : deployments;
    }

    function templateIsDeployedToSite(template = {}, site = "") {
      if (!site || site === "All Sites") return true;
      return templateDeploymentSiteNames(template).includes(site);
    }

    function templatesForSite(templates = [], site = "", selected = "") {
      return templates.filter((template) => template.id === selected || templateIsDeployedToSite(template, site));
    }

    function templateSiteHeaderHtml() {
      return `<div class="template-site-heading">Site</div>`;
    }

    function templateSiteControlsHtml(kind, template = {}) {
      const selectedSites = new Set(templateDeploymentSiteNames(template));
      return `
        <div class="template-site-toggle-row" aria-label="Template site deployment">
          ${templateSiteNames().map((site) => `
            <label class="template-site-toggle" title="${escapeHtml(site)}">
              <input type="checkbox" data-template-site-toggle data-template-site-kind="${kind}" data-template-id="${escapeHtml(template.id)}" value="${escapeHtml(site)}"${selectedSites.has(site) ? " checked" : ""}>
              <span>${escapeHtml(siteTla(site))}</span>
            </label>`).join("")}
        </div>`;
    }

    function refreshTemplateSiteHeaders() {
      const headerHtml = templateSiteHeaderHtml();
      ["manage-asset-template-site-header", "manage-device-template-site-header"].forEach((id) => {
        const header = document.getElementById(id);
        if (header) header.innerHTML = headerHtml;
      });
    }

    let templateDeploymentSaveTimer = null;

    function flushTemplateDeploymentSave({ updateAuditView = false } = {}) {
      if (!templateDeploymentSaveTimer) return;
      clearTimeout(templateDeploymentSaveTimer);
      templateDeploymentSaveTimer = null;
      saveState();
      if (updateAuditView) renderChangeLog();
    }

    function scheduleTemplateDeploymentSave() {
      if (templateDeploymentSaveTimer) clearTimeout(templateDeploymentSaveTimer);
      templateDeploymentSaveTimer = setTimeout(() => {
        templateDeploymentSaveTimer = null;
        saveState();
        renderChangeLog();
      }, 200);
    }

    function updateTemplateSiteDeployment(kind, templateId, siteName, checked) {
      const isAsset = kind === "asset";
      const templates = isAsset ? appState.assetTemplates : appState.deviceTemplates;
      const template = templates.find((item) => item.id === templateId);
      if (!template) return;
      const allSites = templateSiteNames();
      const selectedSites = new Set(templateDeploymentSiteNames(template));
      if (checked) selectedSites.add(siteName);
      else selectedSites.delete(siteName);
      const nextSites = allSites.filter((site) => selectedSites.has(site));
      template.siteDeployments = nextSites.length === allSites.length ? null : nextSites;
      const label = isAsset ? assetTemplateLabel(template) : template.name;
      addChange("Manage", `Updated ${label} template site deployment`, "All Sites");
      scheduleTemplateDeploymentSave();
    }

    function normaliseDeviceTemplate(template = {}) {
      const { requirement: legacyRequirement = "", ...templateWithoutRequirement } = template;
      const interfaces = Array.isArray(template.interfaces) && template.interfaces.length
        ? template.interfaces
        : [{ name: legacyRequirement ? "BVI 1" : "Management", vlan: "", description: "Primary network interface" }];
      const rows = interfaces.map((item) => ({
        name: item.name || "Interface",
        vlan: item.vlan || "",
        description: item.description || ""
      }));
      return {
        ...templateWithoutRequirement,
        ...normaliseNamingTemplate(template, "device"),
        tla: String(template.tla || deriveDeviceTla(template.name)).replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "DEV",
        siteDeployments: normaliseTemplateSiteDeployments(template),
        naming: template.naming || template.customNamingPattern || "",
        description: template.description || "",
        requiresImsi: Boolean(template.requiresImsi || template.requiresIMSI || template.requiresSim || template.simRequired),
        interfaces: rows
      };
    }

    function firmwareDefaultsFromDeviceTemplates(templates = []) {
      return templates
        .filter((template) => template?.name && template?.firmware)
        .map((template) => ({
          id: `firmware-${slug(template.name)}`,
          equipment: template.name,
          version: template.firmware,
          sites: "All Sites"
        }));
    }

    function withVrfDefaults(state) {
      const records = [...(Array.isArray(state.vrfs) ? state.vrfs : []), ...vrfsFromNetworks(state.networks || [])];
      const byName = new Map();
      const base = freshDefaultState();
      records.forEach((record) => {
        if (!record?.name) return;
        const key = record.name.toLowerCase();
        const existing = byName.get(key) || {};
        byName.set(key, {
          id: record.id || vrfId(record.name),
          name: record.name,
          site: record.site || existing.site || siteForVrf(record.name, state.networks || []),
          description: existing.description || record.description || "Routing domain."
        });
      });
      return {
        ...state,
        sites: mergeRecordDefaults(base.sites, Array.isArray(state.sites) ? state.sites : []),
        vrfs: [...byName.values()],
        assetTemplates: mergeRecordDefaults(base.assetTemplates, Array.isArray(state.assetTemplates) ? state.assetTemplates : []).map(normaliseAssetTemplate),
        deviceTemplates: mergeRecordDefaults(base.deviceTemplates, Array.isArray(state.deviceTemplates) ? state.deviceTemplates : []).map((template) => {
          const { firmware, ...cleanTemplate } = template;
          return normaliseDeviceTemplate(cleanTemplate);
        }),
        firmwareTargets: mergeRecordDefaults(
          base.firmwareTargets,
          Array.isArray(state.firmwareTargets) ? state.firmwareTargets : firmwareDefaultsFromDeviceTemplates(state.deviceTemplates || [])
        ),
        reservations: [],
        rbac: normaliseRbac(state.rbac)
      };
    }

    let storedStateFound = false;

    function readStoredState() {
      try {
        if (typeof localStorage !== "undefined") {
          const saved = localStorage.getItem(storageKey);
          if (saved) return JSON.parse(saved);
        }
      } catch {
        // Fall through to the tab fallback used by restricted preview browsers.
      }
      try {
        const fallback = JSON.parse(window.name || "{}");
        if (fallback[storageKey]) return JSON.parse(fallback[storageKey]);
      } catch {
        // No saved state available.
      }
      return null;
    }

    function loadState() {
      const saved = readStoredState();
      storedStateFound = Boolean(saved);
      if (!saved) return freshDefaultState();
      return withVrfDefaults({ ...freshDefaultState(), ...saved });
    }

    appState = loadState();
    let selectedNetworkId = appState.networks[0]?.id || "";
    let selectedAssetId = appState.assets[0]?.id || "";
    let loadedRepositorySites = new Set();
    let repositoryFullHydrated = false;
    let repositoryHydrationPromise = null;
    let activeModalKind = "";
    let activeModalRange = "";
    let activeEditId = "";
    let pendingConfirmAction = null;
    let activeAssetDeviceDrafts = [];
    let selectedBulkAssetIds = new Set();
    let selectedBulkDeviceIds = new Set();
    let selectedBulkNetworkIds = new Set();
    let selectedBulkVrfIds = new Set();
    let selectedBulkAllocationIps = new Set();
    let lastBulkAllocationIp = "";
    let pendingAllocationRangeSelection = null;
    let lastBulkAssetId = "";
    let lastBulkDeviceId = "";
    let pendingIpamImport = null;
    let assetDeviceDraftCounter = 0;
    let initialTestingScopeApplied = false;

    function roleContextOptionLabel(context = {}) {
      const roleId = normaliseRole(context.roleId);
      if (roleId === "technologySuperAdmin" || context.sites?.includes("*")) return `ALL ${roleLabel(roleId)}`;
      const site = context.defaultSite || context.sites?.find((item) => item && item !== "*") || lockedSiteFallback();
      return `${siteTla(site)} ${roleLabel(roleId)}`;
    }

    function contextForSelectorValue(value, contexts = appState?.rbac?.mockUserContexts || []) {
      const raw = String(value || "").trim();
      if (!raw) return null;
      const exact = contexts.find((context) => context.id === raw);
      if (exact) return exact;
      const roleId = normaliseRole(raw);
      return preferredContextForRole(roleId, contexts);
    }

    function preferredContextForRole(roleId, contexts = appState?.rbac?.mockUserContexts || []) {
      const normalisedRole = normaliseRole(roleId);
      const candidates = contexts.filter((context) => normaliseRole(context.roleId) === normalisedRole);
      if (!candidates.length) return null;
      if (normalisedRole === "technologySuperAdmin") return candidates.find((context) => context.sites?.includes("*")) || candidates[0];
      const fallback = lockedSiteFallback();
      return candidates.find((context) => context.defaultSite === fallback || context.sites?.includes(fallback)) || candidates[0];
    }

    function selectedRoleContext() {
      const contexts = appState?.rbac?.mockUserContexts || [];
      if (auth.isAuthenticated) {
        const roleId = raptorRoleFromAuthRole(auth.activeRole);
        const candidates = contexts.filter((context) => normaliseRole(context.roleId) === roleId);
        if (roleId === "technologySuperAdmin") {
          return candidates.find((context) => context.sites?.includes("*")) || candidates[0] || null;
        }
        return candidates.find((context) => (
          context.defaultSite === auth.selectedSite || context.sites?.includes(auth.selectedSite)
        )) || candidates[0] || null;
      }
      return null;
    }

    function currentRoleId() {
      if (auth.isAuthenticated) return selectedRoleContext()?.roleId || raptorRoleFromAuthRole(auth.activeRole);
      return "technologyTechnician";
    }

    function rbacScopePolicy() {
      return appState?.rbac?.scopePolicy || defaultRbac.scopePolicy;
    }

    function lockedSiteFallback() {
      return rbacScopePolicy().lockedSiteFallback || "Northstar Mine";
    }

    function isTechnologySuperAdmin() {
      return currentRoleId() === (rbacScopePolicy().superAdminRoleId || "technologySuperAdmin");
    }

    function roleHasAllSites() {
      return isTechnologySuperAdmin();
    }

    function currentPilotUserContext() {
      const roleId = currentRoleId();
      const selectedContext = selectedRoleContext();
      if (selectedContext) return selectedContext;
      const contexts = appState?.rbac?.mockUserContexts || defaultRbac.mockUserContexts || [];
      return preferredContextForRole(roleId, contexts) || {
        id: `mock-${roleId}`,
        displayName: `${roleLabel(roleId)} pilot user`,
        roleId,
        sites: roleHasAllSites() ? ["*"] : [auth.selectedSite || lockedSiteFallback()],
        defaultSite: roleHasAllSites() ? "" : (auth.selectedSite || lockedSiteFallback()),
        groups: []
      };
    }

    function allowedSitesForCurrentRole() {
      if (roleHasAllSites()) return ["*", ...siteNames()];
      const context = currentPilotUserContext();
      const sites = Array.isArray(context.sites) ? context.sites.filter((site) => site && site !== "*") : [];
      return sites.length ? sites : [context.defaultSite || lockedSiteFallback()];
    }

    function defaultScopedSite() {
      if (roleHasAllSites()) return "";
      const context = currentPilotUserContext();
      return context.defaultSite || allowedSitesForCurrentRole()[0] || lockedSiteFallback();
    }

    function effectiveSiteFilter() {
      if (roleHasAllSites()) return globalSiteFilter?.value || "";
      return defaultScopedSite();
    }

    function siteIsAllowed(site = "") {
      const recordSite = String(site || "").trim();
      if (roleHasAllSites()) {
        const selected = effectiveSiteFilter();
        return !selected || recordSite === selected;
      }
      return allowedSitesForCurrentRole().includes(recordSite);
    }

    function filterByAllowedSite(records = []) {
      return records.filter((record) => {
        if (!record || !Object.prototype.hasOwnProperty.call(record, "site")) return true;
        return siteIsAllowed(record.site);
      });
    }

    function firstAllowedNetworkId() {
      return filterByAllowedSite(appState.networks || [])[0]?.id || "";
    }

    function firstAllowedAssetId() {
      return filterByAllowedSite(appState.assets || [])[0]?.id || "";
    }

    function syncGlobalSiteFilterForRole() {
      const scopedSite = defaultScopedSite() || lockedSiteFallback();
      if (roleHasAllSites()) {
        if (globalSiteFilterShell) globalSiteFilterShell.hidden = false;
        if (globalScopeIndicator) globalScopeIndicator.hidden = true;
        if (globalSiteFilter) {
          globalSiteFilter.disabled = false;
          const validSites = ["", ...siteNames()];
          if (!validSites.includes(globalSiteFilter.value)) globalSiteFilter.value = "";
        }
      } else {
        if (globalSiteFilter) {
          globalSiteFilter.value = scopedSite;
          globalSiteFilter.disabled = true;
        }
        if (globalSiteFilterShell) globalSiteFilterShell.hidden = true;
        if (globalScopeIndicator) globalScopeIndicator.hidden = true;
        if (scopeIndicator) scopeIndicator.textContent = `Scope: ${scopedSite}`;
      }
      updateBrandTitleForRole();

      const selectedNetwork = findNetwork(selectedNetworkId);
      if (selectedNetwork && !siteIsAllowed(selectedNetwork.site)) {
        selectedNetworkId = "";
        allocationPageIndex = 0;
      }
    }

    function updateBrandTitleForRole() {
      if (!brandTitle) return;
      brandTitle.textContent = roleHasAllSites() ? "RAPTOR" : `${siteTla(defaultScopedSite())} RAPTOR`;
    }

    function refreshRoleSelectorOptions() {
      appState.rbac = normaliseRbac(appState.rbac);
      updateAuthStatus();
    }

    function applyInitialTestingScopeDefaults() {
      if (initialTestingScopeApplied) return;
      initialTestingScopeApplied = true;
      if (globalSiteFilter) globalSiteFilter.value = auth.isSuperAdmin ? "" : (auth.selectedSite || lockedSiteFallback());
    }

    function mockAuthSiteOptions() {
      const names = typeof siteNames === "function" ? siteNames() : [];
      return names.length ? names : availableSites;
    }

    function populateMockAuthLanding() {
      if (mockAuthSite && !mockAuthSite.options.length) {
        mockAuthSite.innerHTML = mockAuthSiteOptions().map((site) => (
          `<option value="${escapeHtml(site)}">${escapeHtml(site)}</option>`
        )).join("");
        mockAuthSite.value = auth.selectedSite || "Northstar Mine";
      }
      if (mockAuthRole && !mockAuthRole.options.length) {
        mockAuthRole.innerHTML = mockAuthSelectableRoleOptions.map((role) => (
          `<option value="${escapeHtml(role.value)}">${escapeHtml(role.label)}</option>`
        )).join("");
        const selectedRole = auth.isAuthenticated && auth.activeRole !== mockAuthRoles.SUPER_ADMIN
          ? auth.activeRole
          : mockAuthRoles.READ_ONLY;
        mockAuthRole.value = mockAuthSelectableRoleOptions.some((role) => role.value === selectedRole)
          ? selectedRole
          : mockAuthRoles.READ_ONLY;
      }
      updateMockAuthNote();
    }

    function updateMockAuthNote() {
      if (!mockAuthNote || !mockAuthRole) return;
      const role = normaliseAuthRole(mockAuthRole.value);
      mockAuthNote.textContent = role === mockAuthRoles.SUPER_ADMIN
        ? "Super Admin uses the all-sites RAPTOR context. The site selector is retained as pilot context only."
        : "Future Entra SSO will map App Role claims into this same RAPTOR access state.";
    }

    function clearMagicWordTerminalTimers() {
      if (!magicWordTerminalState) return;
      if (magicWordTerminalState.intervalId) clearInterval(magicWordTerminalState.intervalId);
      if (magicWordTerminalState.timeoutId) clearTimeout(magicWordTerminalState.timeoutId);
      magicWordTerminalState.intervalId = null;
      magicWordTerminalState.timeoutId = null;
    }

    function closeMagicWordTerminalModal() {
      clearMagicWordTerminalTimers();
      magicWordTerminalState?.backdrop?.remove();
      magicWordTerminalState = null;
    }

    function isSessionEndedRoute() {
      return window.location.pathname.replace(/\/+$/, "") === "/session-ended";
    }

    function pushRoute(path) {
      if (window.location.pathname === path) return;
      window.history.pushState({ raptorRoute: path }, "", path);
    }

    function hideSessionEndedScreen() {
      if (sessionEndedShell) sessionEndedShell.hidden = true;
      document.body.classList.remove("session-ended-active");
    }

    function showSessionEndedScreen({ push = true } = {}) {
      auth.logout();
      mockAuthAdminFailureCount = 0;
      hideMockAuthAdminPrompt({ resetFailures: false });
      closeMagicWordTerminalModal();
      if (appShell) appShell.hidden = true;
      if (mockAuthShell) mockAuthShell.hidden = true;
      if (sessionEndedShell) sessionEndedShell.hidden = false;
      document.body.classList.remove("mock-auth-active", "mock-authenticated");
      document.body.classList.add("session-ended-active");
      if (push) pushRoute("/session-ended");
      requestAnimationFrame(() => sessionEndedPlease?.focus());
    }

    function returnToMockAuthLanding() {
      auth.logout();
      mockAuthAdminFailureCount = 0;
      closeMagicWordTerminalModal();
      hideSessionEndedScreen();
      if (isSessionEndedRoute()) pushRoute("/");
      syncAuthGate();
    }

    function openMagicWordTerminalModal() {
      closeMagicWordTerminalModal();
      const backdrop = document.createElement("div");
      backdrop.className = "magic-word-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
      backdrop.setAttribute("aria-labelledby", "magic-word-title");

      const modal = document.createElement("section");
      modal.className = "magic-word-modal";

      const terminalPanel = document.createElement("div");
      terminalPanel.className = "magic-word-terminal-panel";
      const terminalHeader = document.createElement("div");
      terminalHeader.className = "magic-word-terminal-header";
      terminalHeader.id = "magic-word-title";
      terminalHeader.textContent = "RAPTOR terminal";
      const terminalOutput = document.createElement("div");
      terminalOutput.className = "magic-word-terminal-output";
      terminalOutput.setAttribute("aria-live", "polite");
      terminalPanel.append(terminalHeader, terminalOutput);

      const gifPanel = document.createElement("div");
      gifPanel.className = "magic-word-gif-panel is-hidden";
      gifPanel.setAttribute("aria-hidden", "true");
      const gif = document.createElement("img");
      gif.src = magicWordGifSrc;
      gif.alt = "Magic Word access denied animation";
      gif.addEventListener("error", () => {
        if (!gif.src.endsWith(magicWordGifFallbackSrc)) gif.src = magicWordGifFallbackSrc;
      }, { once: true });
      gifPanel.append(gif);

      modal.append(terminalPanel, gifPanel);
      backdrop.append(modal);
      document.body.append(backdrop);

      const totalMagicWordLines = MAGIC_WORD_LINES_BEFORE_GIF + MAGIC_WORD_LINES_AFTER_GIF;
      magicWordTerminalState = {
        backdrop,
        intervalId: null,
        timeoutId: null,
        linesPrinted: 0
      };

      const printLine = () => {
        if (!magicWordTerminalState) return;
        magicWordTerminalState.linesPrinted += 1;
        const line = document.createElement("div");
        line.className = "magic-word-line";
        line.textContent = magicWordLine;
        terminalOutput.append(line);
        terminalOutput.scrollTop = terminalOutput.scrollHeight;

        if (magicWordTerminalState.linesPrinted === MAGIC_WORD_LINES_BEFORE_GIF) {
          gifPanel.classList.remove("is-hidden");
          gifPanel.removeAttribute("aria-hidden");
        }

        if (magicWordTerminalState.linesPrinted >= totalMagicWordLines) {
          clearMagicWordTerminalTimers();
          magicWordTerminalState.timeoutId = setTimeout(() => {
            showSessionEndedScreen({ push: true });
          }, MAGIC_WORD_LINE_INTERVAL_MS);
        }
      };

      magicWordTerminalState.intervalId = setInterval(printLine, MAGIC_WORD_LINE_INTERVAL_MS);
      printLine();
    }

    function handleWrongSuperAdminPassword() {
      mockAuthAdminFailureCount += 1;
      if (mockAuthAdminPassword) {
        mockAuthAdminPassword.value = "";
      }
      if (mockAuthAdminFailureCount < 2) {
        if (mockAuthAdminError) {
          mockAuthAdminError.textContent = "Incorrect Super Admin password.";
          mockAuthAdminError.hidden = false;
        }
        mockAuthAdminPassword?.focus();
        return;
      }
      if (mockAuthAdminError) {
        mockAuthAdminError.textContent = "";
        mockAuthAdminError.hidden = true;
      }
      openMagicWordTerminalModal();
    }

    function hideMockAuthAdminPrompt({ resetFailures = true } = {}) {
      if (mockAuthAdminPanel) mockAuthAdminPanel.hidden = true;
      if (mockAuthAdminPassword) mockAuthAdminPassword.value = "";
      if (mockAuthAdminError) {
        mockAuthAdminError.textContent = "";
        mockAuthAdminError.hidden = true;
      }
      if (resetFailures) mockAuthAdminFailureCount = 0;
    }

    function showMockAuthAdminPrompt() {
      if (!mockAuthAdminPanel) return;
      mockAuthAdminPanel.hidden = false;
      if (mockAuthAdminError) {
        mockAuthAdminError.textContent = "";
        mockAuthAdminError.hidden = true;
      }
      requestAnimationFrame(() => mockAuthAdminPassword?.focus());
    }

    async function submitMockAuthAdminPrompt() {
      if (!mockAuthAdminPassword) return;
      if (mockAuthAdminPassword.value !== superAdminPassword) {
        handleWrongSuperAdminPassword();
        return;
      }
      mockAuthAdminFailureCount = 0;
      hideMockAuthAdminPrompt();
      auth.loginMock(mockAuthSite?.value || "", mockAuthRoles.SUPER_ADMIN);
      syncAuthGate({ render: true });
      showView("home");
      await hydrateRepositoryScopeForCurrentAuth({ persist: true });
    }

    function updateAuthStatus() {
      if (!authStatus) return;
      if (!auth.isAuthenticated) {
        authStatus.textContent = "Not signed in.";
        return;
      }
      const siteLabel = auth.isSuperAdmin ? "All Sites" : (auth.selectedSite || lockedSiteFallback());
      authStatus.textContent = `${authRoleLabel(auth.activeRole)} · ${siteLabel}`;
    }

    function showMockAuthLanding() {
      hideSessionEndedScreen();
      populateMockAuthLanding();
      hideMockAuthAdminPrompt();
      if (appShell) appShell.hidden = true;
      if (mockAuthShell) mockAuthShell.hidden = false;
      document.body.classList.add("mock-auth-active");
      document.body.classList.remove("mock-authenticated", "session-ended-active");
    }

    function showAuthenticatedApp({ render = false } = {}) {
      hideSessionEndedScreen();
      if (mockAuthShell) mockAuthShell.hidden = true;
      if (appShell) appShell.hidden = false;
      document.body.classList.remove("mock-auth-active", "session-ended-active");
      document.body.classList.add("mock-authenticated");
      updateAuthStatus();
      if (render) {
        initialTestingScopeApplied = false;
        renderAll();
      }
    }

    function syncAuthGate(options = {}) {
      if (auth.isAuthenticated) {
        showAuthenticatedApp(options);
      } else {
        showMockAuthLanding();
      }
    }

    function canAccessView(target) {
      if (currentRoleId() === "readOnly") {
        return ["ipam", "assets", "devices"].includes(target);
      }
      if (target === "manage") return canUse("technologySpecialist");
      return true;
    }

    function showView(target) {
      const safeTarget = canAccessView(target) ? target : (currentRoleId() === "readOnly" ? "ipam" : "home");
      navButtons.forEach((item) => item.classList.toggle("active", item.dataset.viewTarget === target));
      views.forEach((view) => view.classList.toggle("active", view.id === `view-${safeTarget}`));
      navButtons.forEach((item) => item.classList.toggle("active", item.dataset.viewTarget === safeTarget));
      title.textContent = pageCopy[safeTarget][0];
      requestAnimationFrame(updateReturnTopButtons);
    }

    function selectedSite() {
      return effectiveSiteFilter().toLowerCase();
    }

    function canUse(minRole = "technologyTechnician") {
      return (roleRank[currentRoleId()] ?? 1) >= (roleRank[normaliseRole(minRole)] ?? 1);
    }

    function can(permission, resource = "global") {
      // Frontend-only pilot check. Backend/API enforcement will replace this
      // with AD / Entra group membership and server-side policy enforcement.
      const roleId = currentRoleId();
      const scoped = appState.rbac?.permissionMatrix?.[roleId]?.[resource];
      if (scoped && Object.prototype.hasOwnProperty.call(scoped, permission)) {
        return Boolean(scoped[permission]);
      }
      const fallbackMinimumRole = {
        view: "readOnly",
        assignIp: "technologyTechnician",
        create: "technologyTechnician",
        edit: "technologyTechnician",
        importExport: "technologySpecialist",
        networks: "technologySpecialist",
        tenants: "technologySpecialist",
        vrfs: "technologySpecialist",
        templates: "technologySuperAdmin",
        firmware: "technologySuperAdmin",
        rbac: "technologySuperAdmin",
        sites: "technologySuperAdmin"
      };
      return canUse(fallbackMinimumRole[permission] || "technologyTechnician");
    }

    function applyActionButtonAccess(scope = document) {
      scope.querySelectorAll("[data-min-role-action]").forEach((button) => {
        const requiredRole = button.dataset.minRoleAction || "technologyTechnician";
        const allowed = canUse(requiredRole);
        button.hidden = !allowed;
        button.disabled = !allowed;
        button.title = allowed ? "" : `${roleLabel(requiredRole)} access required`;
      });
    }

    function matchesSelectedSite(row) {
      return siteIsAllowed(row.dataset.site || "");
    }

    function saveState() {
      const payload = JSON.stringify(appState);
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(storageKey, payload);
          return;
        }
      } catch {
        // Use window.name below when local storage is blocked.
      }
      try {
        const fallback = JSON.parse(window.name || "{}");
        fallback[storageKey] = payload;
        window.name = JSON.stringify(fallback);
      } catch {
        window.name = JSON.stringify({ [storageKey]: payload });
      }
    }

    function clearStoredState() {
      try {
        if (typeof localStorage !== "undefined") localStorage.removeItem(storageKey);
      } catch {
        // Continue clearing the tab fallback below.
      }
      try {
        const fallback = JSON.parse(window.name || "{}");
        delete fallback[storageKey];
        window.name = Object.keys(fallback).length ? JSON.stringify(fallback) : "";
      } catch {
        window.name = "";
      }
    }

    async function clearBrowserCaches() {
      try {
        if (!("caches" in window)) return;
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {
        // Cache API cleanup is best effort; the reset still cache-busts the reload URL.
      }
    }

    function reloadWithCacheBust() {
      const url = new URL(window.location.href);
      url.searchParams.set("devReset", Date.now().toString());
      window.location.replace(url.toString());
    }

    function setDataStatus(message) {
      const status = document.getElementById("data-status");
      if (status) status.textContent = message;
    }

    function siteNamesFromState(state = appState) {
      return (state.sites || []).map((site) => site.name).filter(Boolean);
    }

    function mergeLoadedSiteRecords(fullRecords = [], workingRecords = []) {
      if (repositoryFullHydrated || !loadedRepositorySites.size) return workingRecords;
      return [
        ...fullRecords.filter((record) => !loadedRepositorySites.has(record?.site)),
        ...workingRecords
      ];
    }

    function mergeWorkingStateIntoFullSeed(fullState = freshDefaultState()) {
      return {
        ...fullState,
        sites: appState.sites,
        tenants: appState.tenants,
        networks: mergeLoadedSiteRecords(fullState.networks || [], appState.networks || []),
        vrfs: mergeLoadedSiteRecords(fullState.vrfs || [], appState.vrfs || []),
        assets: mergeLoadedSiteRecords(fullState.assets || [], appState.assets || []),
        devices: mergeLoadedSiteRecords(fullState.devices || [], appState.devices || []),
        assetTemplates: appState.assetTemplates,
        deviceTemplates: appState.deviceTemplates,
        firmwareTargets: appState.firmwareTargets,
        reservations: appState.reservations,
        changeLog: mergeLoadedSiteRecords(fullState.changeLog || [], appState.changeLog || []),
        rbac: appState.rbac,
        repositorySummary: appState.repositorySummary || fullState.repositorySummary || null
      };
    }

    async function dataExportPayload() {
      let state = appState;
      if (!repositoryFullHydrated) {
        try {
          state = mergeWorkingStateIntoFullSeed(await loadFullIpamState());
        } catch {
          setDataStatus("Exporting currently loaded local scope; full repository seed could not be loaded.");
        }
      }
      return {
        schema: exportSchema,
        exportedAt: new Date().toISOString(),
        state
      };
    }

    async function exportPrototypeData() {
      const blob = new Blob([JSON.stringify(await dataExportPayload(), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "raptor-ipam-data.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setDataStatus("Exported local data file.");
    }

    function normalizeImportedState(payload) {
      if (!payload || payload.schema !== exportSchema) {
        throw new Error(`RAPTOR IPAM data schema mismatch: expected ${exportSchema}, received ${payload?.schema || "missing"}.`);
      }
      const imported = payload.state;
      if (!imported || typeof imported !== "object" || Array.isArray(imported)) {
        throw new Error("RAPTOR IPAM data is malformed: missing state object.");
      }
      const requiredArrays = ["tenants", "networks", "assets", "devices"];
      if (!imported || !requiredArrays.every((key) => Array.isArray(imported[key]))) {
        throw new Error("JSON does not look like RAPTOR prototype data.");
      }
      return withVrfDefaults({
        ...freshDefaultState(),
        ...imported,
        tenants: imported.tenants,
        vrfs: Array.isArray(imported.vrfs) ? imported.vrfs : vrfsFromNetworks(imported.networks),
        networks: imported.networks,
        assets: imported.assets,
        devices: imported.devices,
        reservations: Array.isArray(imported.reservations) ? imported.reservations : [],
        assetTemplates: Array.isArray(imported.assetTemplates) ? imported.assetTemplates : undefined,
        deviceTemplates: Array.isArray(imported.deviceTemplates) ? imported.deviceTemplates : undefined,
        firmwareTargets: Array.isArray(imported.firmwareTargets) ? imported.firmwareTargets : undefined,
        changeLog: Array.isArray(imported.changeLog) ? imported.changeLog : []
      });
    }

    function resetAppFromRepositoryState(state, options = {}) {
      appState = normalizeImportedState({ schema: exportSchema, state });
      loadedRepositorySites = new Set(options.fullHydrated ? siteNamesFromState(appState) : (options.loadedSites || []).filter(Boolean));
      repositoryFullHydrated = Boolean(options.fullHydrated);
      syncGlobalSiteFilterForRole();
      selectedNetworkId = firstAllowedNetworkId();
      selectedAssetId = firstAllowedAssetId();
      selectedBulkAssetIds.clear();
      selectedBulkDeviceIds.clear();
      selectedBulkNetworkIds.clear();
      selectedBulkVrfIds.clear();
      selectedBulkAllocationIps.clear();
      if (options.persist) saveState();
    }

    function importPrototypeData(file) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          appState = normalizeImportedState(JSON.parse(reader.result));
          loadedRepositorySites = new Set(siteNamesFromState(appState));
          repositoryFullHydrated = true;
          syncGlobalSiteFilterForRole();
          selectedNetworkId = firstAllowedNetworkId();
          selectedAssetId = firstAllowedAssetId();
          saveState();
          renderAll();
          setDataStatus(`Loaded ${file.name}.`);
        } catch (error) {
          setDataStatus(error.message || "Import failed.");
        }
      };
      reader.onerror = () => setDataStatus("Could not read the selected JSON file.");
      reader.readAsText(file);
    }

    async function importLocalData() {
      if ("showOpenFilePicker" in window) {
        try {
          const [fileHandle] = await window.showOpenFilePicker({
            startIn: "documents",
            multiple: false,
            types: [{
              description: "RAPTOR IPAM JSON",
              accept: { "application/json": [".json"] }
            }]
          });
          if (fileHandle) importPrototypeData(await fileHandle.getFile());
          return;
        } catch (error) {
          if (error?.name === "AbortError") return;
          setDataStatus("Could not open the Documents folder. Use the browser file picker to select local data.");
        }
      }

      const fileInput = document.getElementById("import-data-file");
      if (fileInput) {
        fileInput.value = "";
        fileInput.click();
      }
    }

    function repositoryFailureMessage(error) {
      const message = error?.message || "";
      if (message.includes("schema mismatch") || message.includes("missing state object")) return message;
      return "Could not load RAPTOR IPAM data from repository.";
    }

    function selectedRepositorySite() {
      return auth.selectedSite || globalSiteFilter?.value || defaultScopedSite();
    }

    async function hydrateRepositoryScopeForCurrentAuth({ forceReload = false, persist = true } = {}) {
      if (!auth.isAuthenticated) return;
      const site = selectedRepositorySite();
      const promise = (async () => {
        setDataStatus(auth.isSuperAdmin ? "Loading all-sites repository data..." : `Loading ${site || "site"} repository data...`);
        if (auth.isSuperAdmin) {
          const state = await loadFullIpamState(forceReload);
          resetAppFromRepositoryState(state, { persist, fullHydrated: true });
          renderAll();
          setDataStatus("Loaded all-sites repository data.");
          return;
        }
        if (!site || site === "All Sites") {
          auth.logout();
          syncAuthGate({ render: true });
          setDataStatus("Loaded repository base data.");
          return;
        }
        const state = await loadSiteIpamState(site, forceReload);
        resetAppFromRepositoryState(state, { persist, loadedSites: [site] });
        renderAll();
        setDataStatus(`Loaded ${site} repository data.`);
      })();
      repositoryHydrationPromise = promise;
      try {
        await promise;
      } finally {
        if (repositoryHydrationPromise === promise) repositoryHydrationPromise = null;
      }
    }

    async function loadRepositoryDataOnStartup({ forceReload = false } = {}) {
      setDataStatus("Loading RAPTOR IPAM base data...");
      try {
        const state = await loadBaseIpamState(forceReload);
        resetAppFromRepositoryState(state, { persist: false });
        renderAll();
        if (auth.isAuthenticated) {
          await hydrateRepositoryScopeForCurrentAuth({ forceReload, persist: true });
        } else {
          setDataStatus("Loaded repository base data.");
        }
      } catch (error) {
        renderAll();
        setDataStatus(repositoryFailureMessage(error));
      }
    }

    async function resetDevEnvironment() {
      const resetButton = document.getElementById("load-data");
      setDataStatus("Reloading repository test data...");
      if (resetButton) resetButton.disabled = true;
      try {
        clearStoredState();
        await clearBrowserCaches();
        await loadRepositoryDataOnStartup({ forceReload: true });
        if (!auth.isAuthenticated) syncAuthGate({ render: true });
      } catch (error) {
        setDataStatus(repositoryFailureMessage(error));
      } finally {
        if (resetButton) resetButton.disabled = false;
      }
    }

    function resetPrototypeData() {
      if (!confirm("Reset this prototype back to the demo data?")) return;
      appState = freshDefaultState();
      syncGlobalSiteFilterForRole();
      selectedNetworkId = firstAllowedNetworkId();
      selectedAssetId = firstAllowedAssetId();
      saveState();
      renderAll();
      setDataStatus("Demo data restored.");
    }

    function slug(value) {
      return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `id-${Date.now()}`;
    }

    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#039;"
      }[char]));
    }

    function optionHtml(values, selected = "") {
      return values.map((value) => {
        const valueText = escapeHtml(value);
        return `<option value="${valueText}"${value === selected ? " selected" : ""}>${valueText}</option>`;
      }).join("");
    }

    function alphabeticalCompare(first = "", second = "") {
      return String(first || "").localeCompare(String(second || ""), undefined, { sensitivity: "base", numeric: true });
    }

    function sortedByLabel(records = [], labelFn = (record) => record?.name || "") {
      return [...records].sort((first, second) => alphabeticalCompare(labelFn(first), labelFn(second)));
    }

    function sortedUniqueValues(values = []) {
      return [...new Set(values.filter(Boolean))].sort(alphabeticalCompare);
    }

    function deviceModelValue(device = {}) {
      return String(device.model || "").trim();
    }

    function firmwareTargetModel(target = {}) {
      return String(target.model || target.equipment || "").trim();
    }

    function deviceModelOptions() {
      const deviceModels = filterByAllowedSite(appState.devices || []).map(deviceModelValue);
      const targetModels = (appState.firmwareTargets || []).map(firmwareTargetModel);
      return sortedUniqueValues([...deviceModels, ...targetModels]);
    }

    function deviceModelDatalistHtml(id = "device-model-options") {
      return `<datalist id="${escapeHtml(id)}">${deviceModelOptions().map((model) => `<option value="${escapeHtml(model)}"></option>`).join("")}</datalist>`;
    }

    function modelCountRows() {
      const rows = new Map();
      filterByAllowedSite(appState.devices || []).forEach((device) => {
        const model = deviceModelValue(device);
        if (!model) return;
        const key = model.toLowerCase();
        const current = rows.get(key) || { model, count: 0 };
        current.count += 1;
        rows.set(key, current);
      });
      return rows;
    }

    function firmwareModelRows() {
      const counts = modelCountRows();
      const rows = new Map();
      (appState.firmwareTargets || []).forEach((target) => {
        const model = firmwareTargetModel(target);
        if (!model) return;
        const key = model.toLowerCase();
        rows.set(key, {
          id: target.id || "",
          model,
          version: target.version || "Not set",
          sites: target.sites || "All Sites",
          count: counts.get(key)?.count || 0,
          hasTarget: true
        });
      });
      counts.forEach((item, key) => {
        if (rows.has(key)) return;
        rows.set(key, {
          id: "",
          model: item.model,
          version: "Not set",
          sites: "All Sites",
          count: item.count,
          hasTarget: false
        });
      });
      return [...rows.values()].sort((first, second) => alphabeticalCompare(first.model, second.model));
    }

    function subnetOptionsHtml(selected = "/24") {
      const values = Array.from({ length: 11 }, (_, index) => `/${30 - index}`);
      return values.map((value) => {
        const valueText = escapeHtml(value);
        return `<option value="${valueText}"${value === selected ? " selected" : ""}>${escapeHtml(subnetDisplayLabel(value))}</option>`;
      }).join("");
    }

    function subnetComboFieldHtml(selected = "/24") {
      const subnet = normaliseSubnetValue(selected) || "/24";
      const options = Array.from({ length: 11 }, (_, index) => {
        const value = `/${30 - index}`;
        return {
          value,
          label: subnetDisplayLabel(value),
          matchText: `${subnetDisplayLabel(value)} ${value}`
        };
      });
      return filterableComboHtml({
        label: "Subnet",
        field: "subnet",
        id: "network-subnet",
        placeholder: "255.255.255.0 (/24)",
        options,
        value: subnet,
        freeText: false,
        emptyText: "No matching subnet masks",
        inputAttributes: "data-network-modal-field",
        valueInputAttributes: "data-network-modal-field"
      });
    }

    function datalistOptionsHtml(values = []) {
      return sortedUniqueValues(values).map((value) => `<option value="${escapeHtml(value)}"></option>`).join("");
    }

    function siteNames() {
      return [...new Set((appState?.sites || []).map((site) => site.name).concat(availableSites).filter(Boolean))];
    }

    function siteOptionsHtml(selected = "") {
      const values = roleHasAllSites() ? siteNames() : allowedSitesForCurrentRole();
      return optionHtml(values, roleHasAllSites() ? selected : defaultScopedSite());
    }

    function assetSiteValue(selected = "") {
      if (roleHasAllSites()) return selected || defaultAssetSite();
      return selected || defaultScopedSite() || defaultAssetSite();
    }

    function assetSiteFieldHtml(selected = "") {
      const site = assetSiteValue(selected);
      if (!roleHasAllSites()) {
        return `<input type="hidden" data-field="site" value="${escapeHtml(site)}">`;
      }
      return `<div class="field"><label>Site</label><select data-field="site">${siteOptionsHtml(site)}</select></div>`;
    }

    function assetNameFieldHtml({ value = "", placeholder = "Asset name", manualName = null } = {}) {
      const manualNameAttribute = manualName === null ? "" : ` data-manual-name="${manualName ? "true" : "false"}"`;
      const valueAttribute = value ? ` value="${escapeHtml(value)}"` : "";
      return `<div class="field"><label>Asset name</label><input data-field="name"${manualNameAttribute}${valueAttribute} placeholder="${escapeHtml(placeholder)}"></div>`;
    }

    function assetNameSiteFieldsHtml({ value = "", placeholder = "Asset name", manualName = null, site = "" } = {}) {
      const nameField = assetNameFieldHtml({ value, placeholder, manualName });
      if (roleHasAllSites()) return `<div class="two-col">${nameField}${assetSiteFieldHtml(site)}</div>`;
      return `${nameField}${assetSiteFieldHtml(site)}`;
    }

    function assetNameTemplateFieldsHtml({ value = "", placeholder = "Asset name", manualName = null, site = "", templateFieldHtml = "" } = {}) {
      const nameField = assetNameFieldHtml({ value, placeholder, manualName });
      return `<div class="two-col">${nameField}${templateFieldHtml}</div>${assetSiteFieldHtml(site)}`;
    }

    function siteScopeOptionsHtml(selected = "All Sites") {
      if (!roleHasAllSites()) return optionHtml(allowedSitesForCurrentRole(), defaultScopedSite());
      const values = ["All Sites", ...siteNames()];
      if (selected && !values.includes(selected)) values.push(selected);
      return optionHtml(values, selected);
    }

    function siteSelectAttributes() {
      return roleHasAllSites() ? "" : " disabled";
    }

    function siteScopeSelectAttributes() {
      return roleHasAllSites() ? "" : " disabled";
    }

    function tenantDisplayName(tenant) {
      return tenant?.displayName || tenant?.tenantName || tenantNameLookup[tenant?.name] || tenant?.name || "";
    }

    function tenantOptionsHtml(selected = "") {
      return optionHtml(sortedUniqueValues(appState.tenants.map((tenant) => tenant.name)), selected);
    }

    function vrfOptionValues(selected = "") {
      const visibleVrfs = withVrfDefaults(appState).vrfs.filter((vrf) => {
        const site = vrf.site || siteForVrf(vrf.name, appState.networks) || "";
        return siteIsAllowed(site);
      });
      return [...new Set(visibleVrfs.map((vrf) => vrf.name).concat(filterByAllowedSite(appState.networks).map((network) => network.vrf), selected).filter(Boolean))];
    }

    function vrfOptionsHtml(selected = "") {
      return optionHtml(vrfOptionValues(selected), selected);
    }

    function vrfComboFieldHtml(selected = "", vrfIssue = "") {
      const options = vrfOptionValues(selected).map((vrf) => ({ value: vrf, label: vrf }));
      return filterableComboHtml({
        label: "VRF",
        labelSuffix: violationInfo(vrfIssue),
        field: "vrf",
        id: "network-vrf",
        placeholder: "Select or type VRF",
        options,
        value: selected,
        fieldClass: violationFieldClass(vrfIssue),
        inputAttributes: "data-network-modal-field"
      });
    }

    function networkLabel(network) {
      return `${network.network}${network.subnet}`;
    }

    function subnetMaskFromPrefix(prefix) {
      const length = Number(String(prefix || "/24").replace("/", ""));
      const mask = length <= 0 ? 0 : (0xffffffff << (32 - length)) >>> 0;
      return numberToIp(mask);
    }

    function subnetDisplayLabel(prefix) {
      const value = normaliseSubnetValue(prefix) || "/24";
      return `${subnetMaskFromPrefix(value)} (${value})`;
    }

    function normaliseSubnetValue(value = "") {
      const text = String(value || "").trim();
      const prefixMatch = text.match(/\/([0-9]{1,2})/);
      if (prefixMatch) return `/${prefixMatch[1]}`;
      const maskPrefix = prefixFromSubnetMask(text);
      if (maskPrefix) return maskPrefix;
      const numeric = text.match(/^\d{1,2}$/) ? Number(text) : NaN;
      return Number.isInteger(numeric) ? `/${numeric}` : "";
    }

    function allowedNetworkSubnet(prefix = "") {
      const length = Number(String(prefix || "").replace("/", ""));
      return Number.isInteger(length) && length >= 20 && length <= 30;
    }

    function prefixFromSubnetMask(mask) {
      const parts = String(mask || "").split(".").map((part) => Number(part));
      if (parts.length !== 4 || parts.some((part) => Number.isNaN(part) || part < 0 || part > 255)) return "";
      const binary = parts.map((part) => part.toString(2).padStart(8, "0")).join("");
      if (!/^1*0*$/.test(binary)) return "";
      return `/${binary.indexOf("0") === -1 ? 32 : binary.indexOf("0")}`;
    }

    function subnetFilterMatches(filterValue, prefix) {
      const value = String(filterValue || "").trim().toLowerCase();
      if (!value) return true;
      const slashPrefix = String(prefix || "").toLowerCase();
      const mask = subnetMaskFromPrefix(prefix).toLowerCase();
      const convertedPrefix = prefixFromSubnetMask(value).toLowerCase();
      const plainPrefix = value.startsWith("/") ? value : `/${value}`;
      return slashPrefix.includes(value)
        || slashPrefix === convertedPrefix
        || slashPrefix === plainPrefix
        || mask.includes(value)
        || mask === value;
    }

    function vlanNetworkLabel(network) {
      return `${network.vlan} - ${networkLabel(network)}`;
    }

    function isLteTenantName(tenant = "") {
      return String(tenant || "").trim().toLowerCase() === "lte";
    }

    function normaliseImsi(value = "") {
      return String(value || "").replace(/\D/g, "").slice(0, 18);
    }

    function deviceTemplateRequiresImsi(template = {}) {
      return Boolean(template?.requiresImsi || template?.requiresIMSI || template?.requiresSim || template?.simRequired);
    }

    function networkRequiresImsi(networkOrId = "") {
      const network = typeof networkOrId === "string" ? findNetwork(networkOrId) : networkOrId;
      return isLteTenantName(network?.tenant || "");
    }

    function deviceRequiresImsi({ network = null, template = null, value = "", requiresImsi = false, interfaces = [] } = {}) {
      return Boolean(
        normaliseImsi(value)
        || requiresImsi
        || deviceTemplateRequiresImsi(template)
        || networkRequiresImsi(network)
        || interfaces.some((item) => networkRequiresImsi(item.networkId) || isLteTenantName(item.tenant))
      );
    }

    function deviceImsiSlotHtml(value = "") {
      return `
        <div class="field imsi-field imsi-slot-empty" data-device-imsi-slot>
          <label data-device-imsi-label>IMSI</label>
          <input data-field="imsi" data-device-imsi-input inputmode="numeric" pattern="[0-9]*" maxlength="18" value="${escapeHtml(normaliseImsi(value))}" placeholder="505510500000245">
        </div>`;
    }

    function networkAddressDefaults(network = "", subnet = "/24") {
      const prefix = normaliseSubnetValue(subnet) || "/24";
      if (!isValidIp(network) || !allowedNetworkSubnet(prefix)) return null;
      const length = Number(prefix.replace("/", ""));
      const size = 2 ** (32 - length);
      const base = ipToNumber(network);
      return {
        gateway: numberToIp(base + 1),
        broadcast: numberToIp(base + size - 1)
      };
    }

    function networkModalFieldsHtml(network = {}, { vrfIssue = "" } = {}) {
      const subnet = normaliseSubnetValue(network.subnet || "/24") || "/24";
      const defaults = networkAddressDefaults(network.network || "", subnet);
      const gateway = network.gateway || defaults?.gateway || "";
      const broadcast = defaults?.broadcast || "";
      const apnHidden = isLteTenantName(network.tenant) ? "" : " hidden";
      return `
        <div class="two-col">
          <div class="field"><label>Site</label><select data-field="site"${siteSelectAttributes()}>${siteOptionsHtml(network.site || "")}</select></div>
          <div class="field"><label>Tenant</label><select data-field="tenant" data-network-modal-field>${tenantOptionsHtml(network.tenant || "")}</select></div>
        </div>
        <div class="two-col">
          ${vrfComboFieldHtml(network.vrf || "", vrfIssue)}
          <div class="field" data-network-apn-field${apnHidden}><label>APN</label><input data-field="apn" value="${escapeHtml(network.apn || "")}" placeholder="npi.ops"></div>
        </div>
        <div class="two-col">
          <div class="field"><label>VLAN</label><input data-field="vlan" value="${escapeHtml(network.vlan || "")}" placeholder="300"></div>
          <div class="field"><label>VLAN Name</label><input data-field="vlanName" value="${escapeHtml(network.vlanName || "")}" placeholder="fms-field"></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Network Address</label><input data-field="network" data-network-modal-field value="${escapeHtml(network.network || "")}" placeholder="10.x.x.0"></div>
          ${subnetComboFieldHtml(subnet)}
        </div>
        <div class="two-col">
          <div class="field"><label>Gateway</label><input data-field="gateway" data-network-modal-field data-generated-gateway="${escapeHtml(gateway)}" value="${escapeHtml(gateway)}" placeholder="10.x.x.1"></div>
          <div class="field"><label>Broadcast</label><input data-network-broadcast value="${escapeHtml(broadcast)}" readonly></div>
        </div>`;
    }

    function syncNetworkModalFields(scope = modalBody) {
      const tenant = scope.querySelector('[data-field="tenant"]')?.value || "";
      const apnRow = scope.querySelector("[data-network-apn-field]");
      const apnInput = scope.querySelector('[data-field="apn"]');
      const isLte = isLteTenantName(tenant);
      if (apnRow) apnRow.hidden = !isLte;
      if (!isLte && apnInput) apnInput.value = "-";
      if (isLte && apnInput?.value === "-") apnInput.value = "";

      const subnetInput = scope.querySelector('[data-field="subnet"]');
      const subnet = normaliseSubnetValue(subnetInput?.value || "");
      const defaults = networkAddressDefaults(scope.querySelector('[data-field="network"]')?.value || "", subnet);
      const gatewayInput = scope.querySelector('[data-field="gateway"]');
      const broadcastInput = scope.querySelector("[data-network-broadcast]");
      if (!defaults) {
        if (broadcastInput) broadcastInput.value = "";
        return;
      }
      if (gatewayInput && (!gatewayInput.value.trim() || gatewayInput.value === gatewayInput.dataset.generatedGateway)) {
        gatewayInput.value = defaults.gateway;
      }
      if (gatewayInput) gatewayInput.dataset.generatedGateway = defaults.gateway;
      if (broadcastInput) broadcastInput.value = defaults.broadcast;
    }

    function setupNetworkModalFields(scope = modalBody) {
      syncNetworkModalFields(scope);
      scope.querySelectorAll("[data-filter-combo]").forEach((combo) => syncFilterComboDisplay(combo));
    }

    function networkOptionsHtml(selected = "", site = "", allowBlank = false) {
      const scopedNetworks = site && allowBlank ? appState.networks : filterByAllowedSite(appState.networks);
      const networks = site ? scopedNetworks.filter((network) => network.site === site) : scopedNetworks;
      const visibleNetworks = networks.length || (allowBlank && site) ? networks : scopedNetworks;
      const blank = allowBlank
        ? `<option value=""${!selected ? " selected" : ""}>Select VLAN / CIDR subnet</option>`
        : "";
      return blank + visibleNetworks.map((network) => {
        const label = vlanNetworkLabel(network);
        return `<option value="${escapeHtml(network.id)}"${network.id === selected ? " selected" : ""}>${escapeHtml(label)}</option>`;
      }).join("");
    }

    function importNetworkOptionLabel(network) {
      const vlan = network.vlan ? `VLAN ${network.vlan}` : "No VLAN";
      return `${network.site} | ${vlan} | ${network.network}${network.subnet} | ${network.vlanName || "Unnamed network"}`;
    }

    function importNetworkOptionsHtml(selected = "") {
      const networks = filterByAllowedSite(appState.networks);
      const options = networks.map((network) => {
        return `<option value="${escapeHtml(network.id)}"${network.id === selected ? " selected" : ""}>${escapeHtml(importNetworkOptionLabel(network))}</option>`;
      }).join("");
      return `<option value="">Select existing network</option>${options}`;
    }

    function vlanNumberOptionsHtml(selected = "") {
      const selectedValue = String(selected || "").trim();
      const vlanNumbers = [...new Set(appState.networks.map((network) => String(network.vlan || "").trim()).filter(Boolean))];
      if (selectedValue && !vlanNumbers.includes(selectedValue)) vlanNumbers.push(selectedValue);
      vlanNumbers.sort((a, b) => {
        const numberA = Number(a);
        const numberB = Number(b);
        if (Number.isFinite(numberA) && Number.isFinite(numberB)) return numberA - numberB;
        return a.localeCompare(b);
      });
      const blank = `<option value=""${!selectedValue ? " selected" : ""}>No default VLAN</option>`;
      return blank + vlanNumbers.map((vlan) => (
        `<option value="${escapeHtml(vlan)}"${vlan === selectedValue ? " selected" : ""}>${escapeHtml(vlan)}</option>`
      )).join("");
    }

    function defaultAssetSite() {
      const filteredSite = effectiveSiteFilter();
      return filteredSite || appState.networks[0]?.site || availableSites[0] || "";
    }

    function defaultAssetNetworkId(site = defaultAssetSite()) {
      const scopedNetworks = filterByAllowedSite(appState.networks);
      return scopedNetworks.find((network) => network.site === site)?.id || scopedNetworks[0]?.id || "";
    }

    function findAssetTemplate(id) {
      return appState.assetTemplates.find((template) => template.id === id);
    }

    function findDeviceTemplate(id) {
      return appState.deviceTemplates.find((template) => template.id === id);
    }

    function assetTemplateLabel(template) {
      return `${template.asset} - ${template.model}`;
    }

    function assetTemplateOptionsHtml(selected = "", includeBlank = false, site = "") {
      const hasSelected = appState.assetTemplates.some((template) => template.id === selected);
      const blank = includeBlank || (selected && !hasSelected)
        ? `<option value=""${!selected || !hasSelected ? " selected" : ""}>Custom</option>`
        : "";
      return blank + sortedByLabel(templatesForSite(appState.assetTemplates, site, selected), assetTemplateLabel).map((template) => {
        return `<option value="${escapeHtml(template.id)}"${template.id === selected ? " selected" : ""}>${escapeHtml(assetTemplateLabel(template))}</option>`;
      }).join("");
    }

    function deviceTemplateOptionsHtml(selected = "", includeBlank = false, site = "") {
      const hasSelected = appState.deviceTemplates.some((template) => template.id === selected);
      const blank = includeBlank || (selected && !hasSelected)
        ? `<option value=""${!selected || !hasSelected ? " selected" : ""}>Unknown</option>`
        : "";
      return blank + sortedByLabel(templatesForSite(appState.deviceTemplates, site, selected)).map((template) => {
        return `<option value="${escapeHtml(template.id)}"${template.id === selected ? " selected" : ""}>${escapeHtml(template.name)}</option>`;
      }).join("");
    }

    function isUnknownDeviceTypeValue(value) {
      const normalised = String(value || "").trim().toLowerCase();
      return !normalised || normalised === "imported" || normalised === "unknown" || normalised === "unmapped / imported";
    }

    function deviceTypeDisplay(deviceOrValue) {
      const value = typeof deviceOrValue === "object" ? deviceOrValue?.equipment : deviceOrValue;
      return isUnknownDeviceTypeValue(value) ? "Unknown" : String(value || "");
    }

    function deviceHasUnknownType(device) {
      return isUnknownDeviceTypeValue(device?.equipment) && !deviceTemplateForDevice(device);
    }

    function deviceTypeOptions() {
      return sortedUniqueValues(appState.deviceTemplates.map((template) => template.name));
    }

    function assetTemplateDeviceRows(template) {
      if (Array.isArray(template?.defaultDevices) && template.defaultDevices.length) {
        const existing = template.defaultDevices
          .map((item) => typeof item === "string"
            ? { deviceTemplateId: item, vlan: "", requiresImsi: false }
            : { ...item, requiresImsi: Boolean(item.requiresImsi || item.requiresIMSI || item.requiresSim || item.simRequired) })
          .filter((item) => findDeviceTemplate(item.deviceTemplateId));
        if (existing.length) return existing;
      }
      if (template && "devices" in template) {
        const count = Math.max(0, Number(template.devices) || 0);
        return appState.deviceTemplates.slice(0, count).map((deviceTemplate) => ({ deviceTemplateId: deviceTemplate.id, vlan: "" }));
      }
      return appState.deviceTemplates.slice(0, 1).map((deviceTemplate) => ({ deviceTemplateId: deviceTemplate.id, vlan: "" }));
    }

    function assetTemplateDeviceIds(template) {
      return assetTemplateDeviceRows(template).map((row) => row.deviceTemplateId);
    }

    function assetTemplateDeviceCount(template) {
      return assetTemplateDeviceRows(template).length || Number(template?.devices) || 0;
    }

    function templateForAsset(asset) {
      if (!asset) return null;
      return findAssetTemplate(asset.templateId)
        || appState.assetTemplates.find((template) => template.asset === asset.type && template.model === asset.model)
        || null;
    }

    function assetTemplateUsageCount(template) {
      return appState.assets.filter((asset) => templateForAsset(asset)?.id === template?.id).length;
    }

    function assetTemplateTypeNames() {
      return new Set(appState.assetTemplates.map((template) => template.asset).filter(Boolean));
    }

    function assetInventoryType(asset) {
      const template = templateForAsset(asset);
      if (template) return template.asset;
      return assetTemplateTypeNames().has(asset?.type) ? asset.type : "Custom";
    }

    function assetInventoryTypeDisplay(asset) {
      const template = templateForAsset(asset);
      if (template) return assetMatchesTemplate(asset, template) ? assetTemplateLabel(template) : `${template.asset} - Custom`;
      const displayType = assetInventoryType(asset);
      if (displayType === "Custom") return "Custom";
      return `${displayType} (Custom)`;
    }

    function assetInventoryTypeOptions() {
      return [...new Set(appState.assets
        .filter((asset) => siteIsAllowed(asset.site))
        .map(assetInventoryTypeDisplay)
        .filter(Boolean))]
        .sort((a, b) => a.localeCompare(b));
    }

    function bulkAssetTypeOptions() {
      const templateTypes = [...assetTemplateTypeNames()].sort();
      return templateTypes.includes("Custom") ? templateTypes : [...templateTypes, "Custom"];
    }

    function missingTemplateDeviceNames(asset, devices = appState.devices.filter((device) => device.assetId === asset.id)) {
      const template = templateForAsset(asset);
      if (!template) return [];
      if (template.flagTemplateMismatchViolation === false) return [];
      const actualByTemplate = new Set(devices.map((device) => device.deviceTemplateId).filter(Boolean));
      const actualByEquipment = new Set(devices.map((device) => String(device.equipment || "").toLowerCase()).filter(Boolean));
      return assetTemplateDeviceRows(template)
        .map((row) => findDeviceTemplate(row.deviceTemplateId))
        .filter(Boolean)
        .filter((templateRow) => !actualByTemplate.has(templateRow.id) && !actualByEquipment.has(templateRow.name.toLowerCase()))
        .map((templateRow) => templateRow.name);
    }

    function deviceLikeMatchesTemplate(row, record = {}, site = "") {
      const expectedTemplate = findDeviceTemplate(row.deviceTemplateId);
      if (!expectedTemplate) return false;
      const templateId = record.templateId || record.deviceTemplateId || "";
      const equipment = String(record.equipment || "").toLowerCase();
      const matchesDevice = templateId === expectedTemplate.id || equipment === expectedTemplate.name.toLowerCase();
      if (!matchesDevice) return false;
      const expectedVlan = String(row.vlan || "").trim();
      if (!expectedVlan) return true;
      const network = findNetwork(record.networkId);
      const actualVlan = String(network?.vlan || record.vlan || "").trim();
      const actualSite = network?.site || record.site || site;
      return actualVlan === expectedVlan && (!site || !actualSite || actualSite === site);
    }

    function assetMatchesTemplate(asset, template = templateForAsset(asset)) {
      if (!asset || !template) return false;
      const expectedRows = assetTemplateDeviceRows(template);
      const devices = appState.devices.filter((device) => device.assetId === asset.id);
      if (devices.length !== expectedRows.length) return false;
      const unmatchedRows = [...expectedRows];
      return devices.every((device) => {
        const index = unmatchedRows.findIndex((row) => deviceLikeMatchesTemplate(row, device, asset.site));
        if (index === -1) return false;
        unmatchedRows.splice(index, 1);
        return true;
      });
    }

    function templateMismatchesForDrafts(drafts = [], template, site = "") {
      const mismatches = new Map();
      if (!template) return mismatches;
      const expectedRows = assetTemplateDeviceRows(template).map((row) => ({ ...row }));
      const unmatchedDrafts = [];

      drafts.forEach((draft) => {
        const exactIndex = expectedRows.findIndex((row) => deviceLikeMatchesTemplate(row, draft, site));
        if (exactIndex === -1) {
          unmatchedDrafts.push(draft);
          return;
        }
        expectedRows.splice(exactIndex, 1);
      });

      unmatchedDrafts.forEach((draft) => {
        const expectedByTemplateIndex = expectedRows.findIndex((row) => {
          const expectedTemplate = findDeviceTemplate(row.deviceTemplateId);
          return expectedTemplate && (draft.templateId === expectedTemplate.id || String(draft.equipment || "").toLowerCase() === expectedTemplate.name.toLowerCase());
        });
        if (expectedByTemplateIndex !== -1) {
          const expectedRow = expectedRows.splice(expectedByTemplateIndex, 1)[0];
          mismatches.set(draft.id, {
            networkIssue: `Selected template expects VLAN ${expectedRow.vlan || "from the template"} for this device.`
          });
          return;
        }

        const expectedRow = expectedRows.shift();
        if (expectedRow) {
          const expectedTemplate = findDeviceTemplate(expectedRow.deviceTemplateId);
          mismatches.set(draft.id, {
            templateIssue: `Selected template expects ${expectedTemplate?.name || "a different device type"}${expectedRow.vlan ? ` on VLAN ${expectedRow.vlan}` : ""}.`
          });
          return;
        }

        mismatches.set(draft.id, {
          templateIssue: "This device is not part of the selected asset template."
        });
      });

      return mismatches;
    }

    function assetOptionsHtml(selected = "", site = "") {
      const scopedAssets = filterByAllowedSite(appState.assets);
      const assets = site ? scopedAssets.filter((asset) => asset.site === site) : scopedAssets;
      const visibleAssets = assets.length || !site ? assets : scopedAssets;
      return [`<option value="">Unassigned</option>`].concat(sortedByLabel(visibleAssets).map((asset) => {
        return `<option value="${escapeHtml(asset.id)}"${asset.id === selected ? " selected" : ""}>${escapeHtml(asset.name)}</option>`;
      })).join("");
    }

    function findNetwork(id) {
      return appState.networks.find((network) => network.id === id);
    }

    function findAsset(id) {
      return appState.assets.find((asset) => asset.id === id);
    }

    function uniqueRecordId(prefix, seed, records) {
      const ids = new Set(records.map((record) => record.id));
      const base = `${prefix}-${slug(seed)}`;
      let candidate = base;
      let index = 2;
      while (ids.has(candidate)) {
        candidate = `${base}-${index}`;
        index += 1;
      }
      return candidate;
    }

    function deviceAssetName(device) {
      return findAsset(device.assetId)?.name || "Unassigned";
    }

    function findFirmwareTarget(value = "") {
      const key = String(value || "").trim().toLowerCase();
      if (!key) return null;
      return appState.firmwareTargets.find((item) => firmwareTargetModel(item).toLowerCase() === key)
        || appState.firmwareTargets.find((item) => {
          const targetKey = firmwareTargetModel(item).toLowerCase();
          return targetKey && (key.includes(targetKey) || targetKey.includes(key));
        });
    }

    function targetFirmwareForDevice(device) {
      return findFirmwareTarget(deviceModelValue(device))
        ?.version || findFirmwareTarget(device.equipment || device.name)?.version || "Undefined";
    }

    function firmwarePillClass(value) {
      return value === "Undefined" ? "status-undefined" : "";
    }

    function networkHasMissingVrf(network) {
      if (!network?.vrf) return true;
      return !appState.vrfs.some((vrf) => vrf.name === network.vrf);
    }

    const DEVICE_SITE_NETWORK_ISSUE = "Device IP not configured for a Network assigned to the Device's assigned site.";

    function deviceIpIssue(device) {
      if (!device.ip) return "No IP assigned";
      const network = findNetwork(device.networkId);
      if (!network) return DEVICE_SITE_NETWORK_ISSUE;
      if (networkHasMissingVrf(network)) return `VRF missing for ${network.network}${network.subnet}`;
      if (!ipInNetwork(device.ip, network)) return DEVICE_SITE_NETWORK_ISSUE;
      if (isSystemIpForNetwork(device.ip, network)) return "IP is network, gateway, or broadcast address";
      return "";
    }

    function deviceSoftIssues(device) {
      const issues = [];
      if (device?.orphan || !device?.assetId || !findAsset(device.assetId)) {
        issues.push({ key: "no-asset", label: "No asset assigned" });
      }
      if (deviceHasUnknownType(device)) {
        issues.push({ key: "unknown-device", label: "Device type is unknown" });
      }
      return issues;
    }

    function deviceDisplayStatus(device) {
      const hardIssue = deviceIpIssue(device);
      if (hardIssue) {
        return { issue: hardIssue, status: "Violation", pillClass: "red", rowClass: "violation-row" };
      }
      const softIssues = deviceSoftIssues(device);
      if (!softIssues.length) {
        return { issue: "", status: "Valid", pillClass: "", rowClass: "" };
      }
      return { issue: softIssues.map((item) => item.label).join("; "), status: "Violation", pillClass: "amber", rowClass: "soft-violation-row" };
    }

    function draftDeviceIpIssue(draft) {
      if (!draft.ip) return "No IP assigned";
      const network = findNetwork(draft.networkId);
      if (!network) return DEVICE_SITE_NETWORK_ISSUE;
      if (networkHasMissingVrf(network)) return `VRF missing for ${network.network}${network.subnet}`;
      if (!ipInNetwork(draft.ip, network)) return DEVICE_SITE_NETWORK_ISSUE;
      if (isSystemIpForNetwork(draft.ip, network)) return "IP is network, gateway, or broadcast address";
      return "";
    }

    function assetIpIssue(asset) {
      const devices = appState.devices.filter((device) => device.assetId === asset.id);
      if (!devices.length) return "No devices assigned";
      const missingDevices = missingTemplateDeviceNames(asset, devices);
      if (missingDevices.length) return `Missing configured device${missingDevices.length === 1 ? "" : "s"}: ${missingDevices.join(", ")}`;
      if (devices.some((device) => deviceIpIssue(device))) return "One or more devices has a violation";
      return "";
    }

    function ipViolations() {
      const assetRows = sortedByLabel(appState.assets).map((asset) => {
        const issue = assetIpIssue(asset);
        return issue ? { site: asset.site || "All Sites", type: "Asset", id: asset.id, name: asset.name, issue } : null;
      }).filter(Boolean);
      const deviceRows = sortedByLabel(appState.devices).map((device) => {
        const issue = deviceIpIssue(device);
        return issue ? { site: device.site || "All Sites", type: "Device", id: device.id, name: device.name, issue } : null;
      }).filter(Boolean);
      const networkRows = appState.networks.map((network) => {
        const issue = networkHasMissingVrf(network) ? `VRF missing for ${network.network}${network.subnet}` : "";
        return issue ? { site: network.site || "All Sites", type: "Network", id: network.id, name: network.vlanName || network.network, issue } : null;
      }).filter(Boolean);
      return [...networkRows, ...assetRows, ...deviceRows];
    }

    function formatDateTime(value = new Date()) {
      const date = value instanceof Date ? value : new Date(value);
      const pad = (number) => String(number).padStart(2, "0");
      return [
        date.getFullYear(),
        "-",
        pad(date.getMonth() + 1),
        "-",
        pad(date.getDate()),
        " ",
        pad(date.getHours()),
        ":",
        pad(date.getMinutes()),
        ":",
        pad(date.getSeconds())
      ].join("");
    }

    function pageName(value) {
      if (["IPAM", "Asset", "Device", "Manage"].includes(value)) return value;
      if (value === "Tenant" || value === "Import") return "Manage";
      return "Manage";
    }

    function currentChangeSite(fallback = "") {
      return fallback || effectiveSiteFilter() || selectedNetworkRow()?.dataset.site || "All Sites";
    }

    function addChange(page, description, site = "") {
      appState.changeLog.unshift({
        id: `log-${Date.now()}`,
        site: currentChangeSite(site),
        when: formatDateTime(),
        page: pageName(page),
        description,
        user: "Prototype user"
      });
      appState.changeLog = appState.changeLog.slice(0, 50);
    }

    function updateNetworkInventoryTitle() {
      const title = document.getElementById("network-inventory-title");
      if (!title) return;
      const site = effectiveSiteFilter();
      title.textContent = site ? `${site} Networks` : "Networks";
    }

    navButtons.forEach((button) => {
      button.addEventListener("click", () => showView(button.dataset.viewTarget));
    });

    document.getElementById("home-link").addEventListener("click", () => showView("home"));
    function applyDisplayTheme(theme) {
      const isDark = theme === "dark";
      const isVibe = theme === "vibe";
      document.documentElement.classList.toggle("theme-dark", isDark);
      document.documentElement.classList.toggle("theme-vibe", isVibe);
      document.body.classList.toggle("theme-dark", isDark);
      document.body.classList.toggle("theme-vibe", isVibe);
      if (themeToggle) {
        const toggleLabel = isVibe
          ? "Vibe Mode active - switch to light mode"
          : isDark
            ? "Switch to light mode"
            : "Switch to dark mode";
        themeToggle.setAttribute("aria-checked", String(isDark || isVibe));
        themeToggle.setAttribute("aria-label", toggleLabel);
        themeToggle.title = toggleLabel;
      }
    }

    function savedDisplayTheme() {
      if (typeof localStorage === "undefined") return "light";
      const saved = localStorage.getItem(themeStorageKey);
      return saved === "dark" || saved === "vibe" ? saved : "light";
    }

    function showVibeWelcomePopup() {
      document.querySelector(".vibe-welcome-backdrop")?.remove();
      const backdrop = document.createElement("div");
      backdrop.className = "vibe-welcome-backdrop";
      const popup = document.createElement("section");
      popup.className = "vibe-welcome-popup";
      popup.setAttribute("role", "dialog");
      popup.setAttribute("aria-modal", "true");
      popup.setAttribute("aria-labelledby", "vibe-welcome-title");
      const title = document.createElement("h2");
      title.id = "vibe-welcome-title";
      title.textContent = "Welcome to the Vibe dude";
      const note = document.createElement("p");
      note.textContent = "Rainbow systems online. Enjoy the groove.";
      const closeButton = document.createElement("button");
      closeButton.className = "btn success";
      closeButton.type = "button";
      closeButton.textContent = "Right on";
      popup.append(title, note, closeButton);
      backdrop.append(popup);
      const closePopup = () => {
        backdrop.remove();
      };
      closeButton.addEventListener("click", closePopup);
      document.body.appendChild(backdrop);
      closeButton.focus({ preventScroll: true });
    }

    function closeVersionDreamPopup() {
      if (versionDreamState?.buttonTimer) clearTimeout(versionDreamState.buttonTimer);
      versionDreamState?.backdrop?.remove();
      versionDreamState = null;
    }

    function showVersionDreamPopup() {
      closeVersionDreamPopup();
      const backdrop = document.createElement("div");
      backdrop.className = "version-dream-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
      backdrop.setAttribute("aria-label", "RAPTOR dream mode");

      const image = document.createElement("img");
      image.className = "version-dream-image";
      image.src = versionDreamImageSrc;
      image.alt = "RAPTOR dream mode";
      image.addEventListener("error", () => {
        if (!image.src.endsWith(versionDreamImageFallbackSrc)) image.src = versionDreamImageFallbackSrc;
      }, { once: true });

      const closeButton = document.createElement("button");
      closeButton.className = "btn success version-dream-close";
      closeButton.type = "button";
      closeButton.textContent = "Enough Dreaming, Back to IPAM";
      closeButton.addEventListener("click", closeVersionDreamPopup);

      backdrop.append(image, closeButton);
      document.body.appendChild(backdrop);
      const buttonTimer = setTimeout(() => {
        backdrop.classList.add("show-close");
        closeButton.focus({ preventScroll: true });
      }, versionDreamButtonDelayMs);
      versionDreamState = { backdrop, buttonTimer };
    }

    appVersion?.addEventListener("click", () => {
      const now = Date.now();
      versionDreamClickTimes = versionDreamClickTimes.filter((clickTime) => now - clickTime <= versionDreamClickWindowMs);
      versionDreamClickTimes.push(now);
      if (versionDreamClickTimes.length >= versionDreamClickThreshold) {
        versionDreamClickTimes = [];
        showVersionDreamPopup();
      }
    });

    applyDisplayTheme(savedDisplayTheme());
    themeToggle?.addEventListener("click", () => {
      const now = Date.now();
      vibeToggleTimes = vibeToggleTimes.filter((toggleTime) => now - toggleTime <= vibeToggleWindowMs);
      vibeToggleTimes.push(now);
      const wasVibe = document.documentElement.classList.contains("theme-vibe");
      const nextTheme = wasVibe
        ? "light"
        : document.documentElement.classList.contains("theme-dark")
          ? "light"
          : "dark";
      const themeToApply = !wasVibe && vibeToggleTimes.length >= vibeToggleThreshold ? "vibe" : nextTheme;
      const enteringVibe = themeToApply === "vibe";
      if (enteringVibe || wasVibe) {
        vibeToggleTimes = [];
      }
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(themeStorageKey, themeToApply);
      }
      applyDisplayTheme(themeToApply);
      if (enteringVibe) {
        showVibeWelcomePopup();
      } else {
        document.querySelector(".vibe-welcome-backdrop")?.remove();
      }
    });

    let sidebarAutoCollapsed = false;
    let sidebarUserExpandedNarrow = false;
    let sidebarResizeFrame = null;
    let sidebarResizeObserver = null;

    function expandedSidebarWidth() {
      const value = getComputedStyle(document.documentElement).getPropertyValue("--sidebar-expanded").trim();
      const parsed = Number.parseFloat(value);
      return Number.isFinite(parsed) ? parsed : 246;
    }

    function shouldAutoCollapseSidebar() {
      const shellWidth = appShell?.getBoundingClientRect().width || window.innerWidth;
      const sidebarWidth = expandedSidebarWidth();
      const sidebarWidthShare = sidebarWidth / Math.max(shellWidth, 1);
      return sidebarWidthShare > sidebarAutoCollapseMaxWidthShare
        || shellWidth - sidebarWidth < sidebarAutoCollapseMainMinWidth;
    }

    function updateSidebarCollapseLabel() {
      if (!sidebarCollapse) return;
      const collapsed = document.body.classList.contains("sidebar-collapsed");
      sidebarCollapse.title = collapsed ? "Expand navigation" : "Collapse navigation";
      sidebarCollapse.setAttribute("aria-label", sidebarCollapse.title);
    }

    function syncResponsiveSidebarCollapse() {
      const narrow = shouldAutoCollapseSidebar();
      if (narrow) {
        if (!sidebarUserExpandedNarrow) {
          document.body.classList.add("sidebar-collapsed");
          sidebarAutoCollapsed = true;
        }
      } else {
        if (sidebarAutoCollapsed) {
          document.body.classList.remove("sidebar-collapsed");
        }
        sidebarAutoCollapsed = false;
        sidebarUserExpandedNarrow = false;
      }
      updateSidebarCollapseLabel();
    }

    function scheduleResponsiveSidebarCollapse() {
      if (sidebarResizeFrame) return;
      sidebarResizeFrame = requestAnimationFrame(() => {
        sidebarResizeFrame = null;
        syncResponsiveSidebarCollapse();
      });
    }

    sidebarCollapse?.addEventListener("click", () => {
      const nextCollapsed = !document.body.classList.contains("sidebar-collapsed");
      document.body.classList.toggle("sidebar-collapsed", nextCollapsed);
      if (shouldAutoCollapseSidebar()) {
        sidebarUserExpandedNarrow = !nextCollapsed;
        sidebarAutoCollapsed = nextCollapsed;
      } else {
        sidebarUserExpandedNarrow = false;
        sidebarAutoCollapsed = false;
      }
      updateSidebarCollapseLabel();
    });
    updateSidebarCollapseLabel();
    syncResponsiveSidebarCollapse();
    window.addEventListener("resize", scheduleResponsiveSidebarCollapse);
    if (window.ResizeObserver && appShell) {
      sidebarResizeObserver = new ResizeObserver(scheduleResponsiveSidebarCollapse);
      sidebarResizeObserver.observe(appShell);
    }
    document.querySelectorAll("[data-view-link]").forEach((button) => {
      button.addEventListener("click", () => showView(button.dataset.viewLink));
    });

    let helpMenuOpen = false;
    let activeHelpTopic = null;
    let activeHelpStepIndex = 0;
    let helpTourOpenedModal = false;
    let helpTourStagedBulkSelection = false;
    let helpTourRepositionFrame = null;

    const helpWalkthroughs = [
      {
        id: "view-ip-allocation",
        label: "Viewing an IP Allocation",
        minRole: "readOnly",
        steps: [
          {
            title: "Open IPAM",
            text: "Start in IPAM to see the networks your role and site access allow. The top table is the subnet list; the lower pane is the address allocation view.",
            selector: '[data-view-target="ipam"]',
            prepare: () => helpShowView("ipam")
          },
          {
            title: "Choose a Network",
            text: "Select a network row to load its subnet allocation. RAPTOR keeps the selected subnet active so the allocation view updates as you filter.",
            selector: "#ipam-table tbody tr:not([hidden])",
            prepare: helpFocusFirstNetwork
          },
          {
            title: "Read the Visualiser",
            text: "Use the subnet visualiser as a quick colour reference for available, used, and reserved addresses in the selected network.",
            selector: "#ip-visualizer-grid",
            prepare: helpFocusFirstNetwork
          },
          {
            title: "Read the Address Table",
            text: "Use the address table when you need the exact asset, device, and status detail behind each allocation.",
            selector: "#allocation-address-list",
            prepare: helpFocusFirstNetwork
          },
          {
            title: "Inspect an IP",
            text: "Click an address to inspect or assign it. Read Only users can still view allocation detail without changing production data.",
            selector: "#allocation-address-list tr.assignable, #ip-visualizer-grid .ip-cell",
            prepare: helpFocusFirstNetwork
          }
        ]
      },
      {
        id: "ip-allocation",
        label: "IP Allocation",
        minRole: "technologyTechnician",
        steps: [
          {
            title: "Select the Subnet",
            text: "Technicians allocate from the IPAM subnet view. Pick the network first so RAPTOR can validate the tenant, VLAN, and available addresses.",
            selector: "#ipam-table tbody tr:not([hidden])",
            prepare: helpFocusFirstNetwork
          },
          {
            title: "Pick an Available Address",
            text: "Green addresses are available. Click a single available IP when you are assigning or changing one device address.",
            selector: "#ip-visualizer-grid .ip-cell.available",
            prepare: helpFocusFirstNetwork
          },
          {
            title: "Complete the Allocation",
            text: "The allocation popup asks for the asset and device. If the device already has an IP, RAPTOR checks that you really want to move it before saving.",
            selector: "#modal-body",
            prepare: helpOpenFirstAvailableAllocation
          },
          {
            title: "Allocate",
            text: "Use ALLOCATE only after the asset and device match the field change you intend to make. This walkthrough will not press save for you.",
            selector: "#confirm-modal",
            prepare: helpOpenFirstAvailableAllocation
          }
        ]
      },
      {
        id: "multiple-ip-allocation",
        label: "Multiple IP Allocation",
        minRole: "technologySpecialist",
        steps: [
          {
            title: "Open an Allocation Table",
            text: "Specialists can bulk select assignable rows from the allocation table. This is useful when staging many addresses in a /24 or larger subnet.",
            selector: "#allocation-address-list",
            prepare: helpFocusFirstNetwork
          },
          {
            title: "Select a Range",
            text: "Tick the first IP, then hold Shift and tick another IP. RAPTOR selects every assignable address between those two points.",
            selector: "#allocation-address-list tr.assignable [data-bulk-allocation-ip]",
            prepare: helpFocusFirstNetwork
          },
          {
            title: "Use Bulk Actions",
            text: "The bulk action bar appears once multiple IPs are selected. Assign, edit, unassign, or clear the staged selection from here.",
            selector: "#allocation-bulk-actions",
            prepare: helpStageBulkAllocationSelection
          },
          {
            title: "Assign or Edit Selected",
            text: "Assign / Edit Selected lets you apply an asset, device naming pattern, or unassignment workflow to all selected addresses at once.",
            selector: "#allocation-bulk-edit",
            prepare: helpStageBulkAllocationSelection
          }
        ]
      },
      {
        id: "create-tenant-vrf-network",
        label: "Creating a Tenant, VRF & Network",
        minRole: "technologySpecialist",
        steps: [
          {
            title: "Open Management",
            text: "Network build work starts in Manage. Specialists can create tenants, VRFs, and networks for their assigned site scope.",
            selector: '[data-view-target="manage"]',
            prepare: () => helpShowManageTab("tenants")
          },
          {
            title: "Create the Tenant",
            text: "Create the tenant first so every later VRF and network can carry the right operational ownership.",
            selector: '[data-action-for="tenants"]',
            prepare: () => helpShowManageTab("tenants")
          },
          {
            title: "Tenant Details",
            text: "Give the tenant a clear TLA and description. LTE tenants unlock APN and IMSI-aware workflows elsewhere in RAPTOR.",
            selector: "#modal-body",
            prepare: () => helpOpenCreateModal("create-tenant")
          },
          {
            title: "Create the VRF",
            text: "After the tenant exists, create the VRF. This groups routing domains before networks are added.",
            selector: '[data-action-for="vrfs"]',
            prepare: () => {
              helpCloseTutorialModal();
              helpShowManageTab("vrfs");
            }
          },
          {
            title: "Create the Network",
            text: "Move to Networks and create the VLAN, subnet, gateway, broadcast, and optional LTE APN in one structured workflow.",
            selector: '[data-action-for="networks"]',
            prepare: () => {
              helpCloseTutorialModal();
              helpShowManageTab("networks");
            }
          },
          {
            title: "Network Details",
            text: "RAPTOR calculates subnet context and keeps the network tied to the selected tenant and VRF, which protects later IP allocation.",
            selector: "#modal-body",
            prepare: () => helpOpenCreateModal("create-network")
          }
        ]
      },
      {
        id: "create-asset",
        label: "Creating an Asset",
        minRole: "technologyTechnician",
        steps: [
          {
            title: "Open Assets",
            text: "Assets represent the operational item that owns one or more devices. Start from Asset inventory.",
            selector: '[data-view-target="assets"]',
            prepare: () => helpShowView("assets")
          },
          {
            title: "Add Asset",
            text: "Use + Asset to create an asset, then add any devices that should be installed on it.",
            selector: '#view-assets [data-modal="asset"]',
            prepare: () => helpShowView("assets")
          },
          {
            title: "Build the Asset",
            text: "Choose the asset template, name, and devices. Device rows can inherit template rules while still allowing controlled customisation.",
            selector: "#modal-body",
            prepare: () => helpOpenCreateModal("asset")
          }
        ]
      },
      {
        id: "edit-delete-asset",
        label: "Editing & Deleting an Asset",
        minRole: "technologyTechnician",
        steps: [
          {
            title: "Find the Asset",
            text: "Filter by asset name or IP to find the asset. IP search checks associated devices, even though network columns are not displayed here.",
            selector: "#asset-table-body tr",
            prepare: helpShowAssetsWithRows
          },
          {
            title: "Edit the Asset",
            text: "Open a row to update the asset, adjust its devices, or fix flagged template and network discrepancies.",
            selector: "#modal-body",
            prepare: helpOpenFirstAssetEditor
          },
          {
            title: "Delete with Care",
            text: "Delete is kept inside the edit popup to make destructive changes deliberate. Check device relationships before removing an asset.",
            selector: "#modal-body .btn.danger, #modal-body .danger",
            prepare: helpOpenFirstAssetEditor
          }
        ]
      },
      {
        id: "create-asset-template",
        label: "Creating an Asset Template",
        minRole: "technologySuperAdmin",
        steps: [
          {
            title: "Open Asset Templates",
            text: "Super Admins manage shared asset templates from Manage > Asset. Templates define standard asset type, role, acronym, and site deployment.",
            selector: '[data-manage-tab="assets"]',
            prepare: () => helpShowManageTab("assets")
          },
          {
            title: "Add Asset Template",
            text: "Use + Asset Template to create a reusable base. Assets may customise from this base while still counting against template usage.",
            selector: '[data-action-for="assets"]',
            prepare: () => helpShowManageTab("assets")
          },
          {
            title: "Template Details",
            text: "Specify the template naming and deployment sites. Site choices decide which specialists can use the template in their scoped work.",
            selector: "#modal-body",
            prepare: () => helpOpenCreateModal("create-asset-template")
          }
        ]
      },
      {
        id: "create-device",
        label: "Creating a Device",
        minRole: "technologyTechnician",
        steps: [
          {
            title: "Open Devices",
            text: "Devices hold the network-facing endpoint details: name, IP, type, asset relationship, firmware, and IMSI where LTE applies.",
            selector: '[data-view-target="devices"]',
            prepare: () => helpShowView("devices")
          },
          {
            title: "Add Device",
            text: "Use + Device when installing a standalone device or when the asset builder does not already create it for you.",
            selector: '#view-devices [data-modal="device"]',
            prepare: () => helpShowView("devices")
          },
          {
            title: "Device Details",
            text: "Pick the network/CIDR first so RAPTOR can determine tenant context. LTE networks reveal IMSI capture for SIM-managed devices.",
            selector: "#modal-body",
            prepare: () => helpOpenCreateModal("device")
          }
        ]
      },
      {
        id: "edit-delete-device",
        label: "Editing & Deleting a Device",
        minRole: "technologyTechnician",
        steps: [
          {
            title: "Find the Device",
            text: "Use the filters to locate the device by name, IP, type, asset, tenancy, IMSI, or status.",
            selector: "#device-table-body tr",
            prepare: helpShowDevicesWithRows
          },
          {
            title: "Edit the Device",
            text: "Open the row to change the device type, model, asset, network, IP, firmware target, or LTE IMSI when required.",
            selector: "#modal-body",
            prepare: helpOpenFirstDeviceEditor
          },
          {
            title: "Delete with Care",
            text: "Delete removes the device relationship and its allocation. Use status flags first to understand why the device looks incorrect.",
            selector: "#modal-body .btn.danger, #modal-body .danger",
            prepare: helpOpenFirstDeviceEditor
          }
        ]
      },
      {
        id: "create-device-template",
        label: "Creating a Device Template",
        minRole: "technologySuperAdmin",
        steps: [
          {
            title: "Open Device Templates",
            text: "Super Admins manage shared device templates from Manage > Devices. These provide standard device type, acronym, description, and deployment sites.",
            selector: '[data-manage-tab="devices"]',
            prepare: () => helpShowManageTab("devices")
          },
          {
            title: "Add Device Template",
            text: "Use + Device Template to define a reusable base for new devices. LTE-capable templates can be marked for IMSI assignment.",
            selector: '[data-action-for="devices"]',
            prepare: () => helpShowManageTab("devices")
          },
          {
            title: "Template Details",
            text: "Add template naming and network interface expectations here. Deployed sites control where the template is available.",
            selector: "#modal-body",
            prepare: () => helpOpenCreateModal("create-equipment")
          }
        ]
      }
    ];

    function helpTopicAllowed(topic) {
      return !topic.minRole || normaliseRole(topic.minRole) === "readOnly" || canUse(topic.minRole);
    }

    function isHelpElementVisible(element) {
      if (!element) return false;
      if (element.hidden) return false;
      if (element.closest("[hidden]")) return false;
      return element.getClientRects().length > 0;
    }

    function firstVisibleHelpElement(selector) {
      return [...document.querySelectorAll(selector)].find(isHelpElementVisible) || document.querySelector(selector);
    }

    function helpStepElement(step) {
      if (!step) return null;
      if (typeof step.selector === "function") return step.selector();
      if (Array.isArray(step.selector)) {
        for (const selector of step.selector) {
          const target = firstVisibleHelpElement(selector);
          if (target) return target;
        }
        return null;
      }
      return firstVisibleHelpElement(step.selector);
    }

    function renderHelpMenu() {
      if (!helpMenuList) return;
      const availableTopics = helpWalkthroughs.filter(helpTopicAllowed);
      helpMenuList.innerHTML = availableTopics.map((topic) => `
        <button class="help-topic-button" type="button" data-help-topic="${escapeHtml(topic.id)}">
          <span>${escapeHtml(topic.label)}</span>
          <span class="help-topic-arrow" aria-hidden="true">&gt;</span>
        </button>
      `).join("");
    }

    function positionHelpMenu() {
      if (!helpMenu || !helpButton || helpMenu.hidden) return;
      const trigger = helpButton.getBoundingClientRect();
      const menuWidth = helpMenu.offsetWidth || 360;
      const menuHeight = helpMenu.offsetHeight || 420;
      const gutter = 12;
      const left = Math.min(trigger.right + gutter, window.innerWidth - menuWidth - gutter);
      const top = Math.max(gutter, Math.min(trigger.bottom - menuHeight, window.innerHeight - menuHeight - gutter));
      helpMenu.style.left = `${Math.max(gutter, left)}px`;
      helpMenu.style.top = `${top}px`;
      helpMenu.style.transformOrigin = "left bottom";
    }

    function openHelpMenu() {
      if (!helpMenu || !helpButton) return;
      stopHelpTour({ closeMenu: false });
      renderHelpMenu();
      helpMenu.hidden = false;
      helpMenuOpen = true;
      helpButton.setAttribute("aria-expanded", "true");
      requestAnimationFrame(positionHelpMenu);
    }

    function closeHelpMenu() {
      if (!helpMenu || !helpButton) return;
      helpMenu.hidden = true;
      helpMenuOpen = false;
      helpButton.setAttribute("aria-expanded", "false");
    }

    function toggleHelpMenu() {
      if (helpMenuOpen) closeHelpMenu();
      else openHelpMenu();
    }

    function helpShowView(target) {
      helpCloseTutorialModal();
      showView(target);
      document.getElementById(`view-${target}`)?.scrollIntoView({ block: "start", inline: "nearest", behavior: "smooth" });
    }

    function helpShowManageTab(target) {
      helpShowView("manage");
      selectManageTab(target);
      document.querySelector(`[data-manage-tab="${target}"]`)?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
    }

    function helpFocusFirstNetwork() {
      helpShowView("ipam");
      filterIpam();
      const row = selectedNetworkRow() || firstVisibleHelpElement("#ipam-table tbody tr:not([hidden])") || firstVisibleHelpElement("#ipam-table tbody tr");
      if (row) updateNetwork(row);
    }

    function helpOpenCreateModal(kind) {
      helpCloseTutorialModal();
      openModal(kind);
      helpTourOpenedModal = true;
    }

    function helpOpenFirstAvailableAllocation() {
      helpFocusFirstNetwork();
      const cell = firstVisibleHelpElement("#ip-visualizer-grid .ip-cell.available:not([disabled])");
      if (cell?.dataset.ip && canUse("technologyTechnician")) {
        helpCloseTutorialModal();
        openModal("assign-range", cell.dataset.ip);
        helpTourOpenedModal = true;
      }
    }

    function helpStageBulkAllocationSelection() {
      helpFocusFirstNetwork();
      if (!canUse("technologySpecialist")) return;
      const ips = currentAllocationPageIps().slice(0, 3);
      if (!ips.length) return;
      selectedBulkAllocationIps.clear();
      ips.forEach((ip) => selectedBulkAllocationIps.add(ip));
      helpTourStagedBulkSelection = true;
      renderAllocation();
    }

    function helpShowAssetsWithRows() {
      helpShowView("assets");
      renderAssets();
    }

    function helpShowDevicesWithRows() {
      helpShowView("devices");
      renderDevices();
    }

    function helpOpenFirstAssetEditor() {
      helpShowAssetsWithRows();
      const row = firstVisibleHelpElement("#asset-table-body [data-asset-id]");
      if (row?.dataset.assetId && canUse("technologyTechnician")) {
        helpCloseTutorialModal();
        openEditAsset(row.dataset.assetId);
        helpTourOpenedModal = true;
      }
    }

    function helpOpenFirstDeviceEditor() {
      helpShowDevicesWithRows();
      const row = firstVisibleHelpElement("#device-table-body [data-device-id]");
      if (row?.dataset.deviceId && canUse("technologyTechnician")) {
        helpCloseTutorialModal();
        openEditDevice(row.dataset.deviceId);
        helpTourOpenedModal = true;
      }
    }

    function helpCloseTutorialModal() {
      if (helpTourOpenedModal && typeof closeModal === "function") {
        closeModal();
      }
      helpTourOpenedModal = false;
    }

    function cleanupHelpTourState() {
      if (helpTourStagedBulkSelection) {
        selectedBulkAllocationIps.clear();
        lastBulkAllocationIp = "";
        pendingAllocationRangeSelection = null;
        renderAllocation();
      }
      helpTourStagedBulkSelection = false;
      helpCloseTutorialModal();
    }

    function queueHelpTourReposition() {
      if (!activeHelpTopic || helpTourLayer?.hidden || helpTourRepositionFrame) return;
      helpTourRepositionFrame = requestAnimationFrame(() => {
        helpTourRepositionFrame = null;
        positionHelpStep(activeHelpTopic.steps[activeHelpStepIndex]);
      });
    }

    function positionHelpStep(step) {
      if (!helpTourLayer || !helpTourHighlight || !helpTourBubble || !step) return;
      const target = helpStepElement(step) || document.querySelector(".main") || document.body;
      if (target?.scrollIntoView) {
        target.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
      }
      window.setTimeout(() => {
        const rect = (helpStepElement(step) || target).getBoundingClientRect();
        const pad = step.padding ?? 7;
        const left = Math.max(8, rect.left - pad);
        const top = Math.max(8, rect.top - pad);
        const width = Math.max(36, Math.min(window.innerWidth - left - 8, rect.width + (pad * 2)));
        const height = Math.max(34, Math.min(window.innerHeight - top - 8, rect.height + (pad * 2)));
        helpTourHighlight.style.left = `${left}px`;
        helpTourHighlight.style.top = `${top}px`;
        helpTourHighlight.style.width = `${width}px`;
        helpTourHighlight.style.height = `${height}px`;

        const bubbleWidth = helpTourBubble.offsetWidth || 360;
        const bubbleHeight = helpTourBubble.offsetHeight || 220;
        const gutter = 18;
        let bubbleLeft = left + width + gutter;
        if (bubbleLeft + bubbleWidth > window.innerWidth - 12) {
          bubbleLeft = left - bubbleWidth - gutter;
        }
        if (bubbleLeft < 12) {
          bubbleLeft = Math.min(window.innerWidth - bubbleWidth - 12, Math.max(12, left + (width / 2) - (bubbleWidth / 2)));
        }
        let bubbleTop = top;
        if (bubbleTop + bubbleHeight > window.innerHeight - 12) {
          bubbleTop = window.innerHeight - bubbleHeight - 12;
        }
        if (bubbleTop < 12) bubbleTop = 12;
        helpTourBubble.style.left = `${bubbleLeft}px`;
        helpTourBubble.style.top = `${bubbleTop}px`;
      }, step.scrollDelay ?? 120);
    }

    async function showHelpStep() {
      if (!activeHelpTopic || !helpTourLayer) return;
      const step = activeHelpTopic.steps[activeHelpStepIndex];
      if (!step) {
        stopHelpTour();
        return;
      }
      if (activeHelpStepIndex === 0) cleanupHelpTourState();
      await Promise.resolve(step.prepare?.());
      if (helpTourTitle) helpTourTitle.textContent = step.title;
      if (helpTourText) helpTourText.textContent = `${step.text} Click the highlighted area to continue.`;
      if (helpTourStep) helpTourStep.textContent = `Step ${activeHelpStepIndex + 1} of ${activeHelpTopic.steps.length} - ESC exits`;
      if (helpTourProgress) {
        helpTourProgress.style.setProperty("--help-progress", `${((activeHelpStepIndex + 1) / activeHelpTopic.steps.length) * 100}%`);
      }
      positionHelpStep(step);
    }

    function startHelpTour(topicId) {
      const topic = helpWalkthroughs.find((item) => item.id === topicId);
      if (!topic || !helpTopicAllowed(topic) || !helpTourLayer) return;
      closeHelpMenu();
      closeModal();
      activeHelpTopic = topic;
      activeHelpStepIndex = 0;
      helpTourOpenedModal = false;
      helpTourLayer.hidden = false;
      document.body.classList.add("help-tour-active");
      showHelpStep();
      helpTourHighlight?.focus({ preventScroll: true });
    }

    function stopHelpTour({ closeMenu = true } = {}) {
      if (!activeHelpTopic && helpTourLayer?.hidden) {
        if (closeMenu) closeHelpMenu();
        return;
      }
      cleanupHelpTourState();
      activeHelpTopic = null;
      activeHelpStepIndex = 0;
      if (helpTourLayer) helpTourLayer.hidden = true;
      document.body.classList.remove("help-tour-active");
      if (closeMenu) closeHelpMenu();
      helpButton?.focus({ preventScroll: true });
    }

    function advanceHelpTour() {
      if (!activeHelpTopic) return;
      activeHelpStepIndex += 1;
      if (activeHelpStepIndex >= activeHelpTopic.steps.length) {
        stopHelpTour();
        return;
      }
      showHelpStep();
    }

    helpButton?.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleHelpMenu();
    });

    helpMenuClose?.addEventListener("click", closeHelpMenu);

    helpMenuList?.addEventListener("click", (event) => {
      const topicButton = event.target.closest("[data-help-topic]");
      if (!topicButton) return;
      startHelpTour(topicButton.dataset.helpTopic);
    });

    helpTourHighlight?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      advanceHelpTour();
    });

    helpTourBlocker?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });

    helpTourExit?.addEventListener("click", () => stopHelpTour());

    document.addEventListener("click", (event) => {
      if (!helpMenuOpen) return;
      if (helpMenu?.contains(event.target) || helpButton?.contains(event.target)) return;
      closeHelpMenu();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (activeHelpTopic) {
        event.preventDefault();
        stopHelpTour();
        return;
      }
      if (helpMenuOpen) closeHelpMenu();
    });

    window.addEventListener("resize", () => {
      positionHelpMenu();
      queueHelpTourReposition();
    });
    window.addEventListener("scroll", queueHelpTourReposition, true);

    const modalBackdrop = document.getElementById("modal-backdrop");
    const modalShell = modalBackdrop.querySelector(".modal");
    const modalTitle = document.getElementById("modal-title");
    const modalFeedback = document.getElementById("modal-feedback");
    const modalBody = document.getElementById("modal-body");
    const modalCancel = document.getElementById("cancel-modal");
    const modalConfirm = document.getElementById("confirm-modal");
    const modalActions = modalBackdrop.querySelector(".modal-actions");
    let nestedDeviceDraftId = "";
    const allocationGrid = document.getElementById("ip-visualizer-grid");
    const allocationList = document.getElementById("allocation-address-list");
    const allocationExtraTables = document.getElementById("allocation-extra-tables");
    const allocationRange = document.getElementById("visualizer-range");
    const allocationPageLabel = document.getElementById("allocation-page-label");
    const allocationPrevPage = document.getElementById("allocation-prev-page");
    const allocationNextPage = document.getElementById("allocation-next-page");
    const ipamReturnTop = document.getElementById("ipam-return-top");
    const assetReturnTop = document.getElementById("asset-return-top");
    const deviceReturnTop = document.getElementById("device-return-top");
    let allocationPageIndex = 0;
    let assetDeviceSortDirection = "";
    let manageVrfNetworkSortDirection = "desc";
    let manageNetworkUtilSortDirection = "desc";

    function currentAddressRecords() {
      const records = {};
      appState.devices.forEach((device) => {
        const addRecord = (ip, networkId = device.networkId, label = device.name) => {
          if (!ip) return;
          records[ip] = {
            status: "used",
            asset: deviceAssetName(device),
            device: label,
            tenant: device.tenant,
            networkId
          };
        };
        addRecord(device.ip);
        (Array.isArray(device.interfaces) ? device.interfaces : []).forEach((item) => {
          if (item.ip === device.ip) return;
          addRecord(item.ip, item.networkId || device.networkId, item.deviceName || `${device.name} ${item.interfaceName || item.name || "interface"}`.trim());
        });
      });
      return records;
    }

    function deviceHasIp(device, ip) {
      if (!ip) return false;
      return device.ip === ip || (Array.isArray(device.interfaces) ? device.interfaces : []).some((item) => item.ip === ip);
    }

    function ipUsedByOtherDevice(ip, { deviceId = "", assetId = "" } = {}) {
      if (!ip) return false;
      return appState.devices.some((device) => {
        if (device.id === deviceId) return false;
        if (assetId && device.assetId === assetId) return false;
        return deviceHasIp(device, ip);
      });
    }

    function selectedNetworkRow() {
      const row = document.querySelector("#ipam-table tbody tr.selected");
      return row && !row.hidden ? row : null;
    }

    function selectedSubnetLabel(row = selectedNetworkRow()) {
      return row ? `${row.dataset.network}${row.dataset.subnet}` : "";
    }

    function ipToNumber(ip) {
      return ip.split(".").reduce((total, part) => (total * 256) + Number(part), 0) >>> 0;
    }

    function numberToIp(number) {
      return [
        (number >>> 24) & 255,
        (number >>> 16) & 255,
        (number >>> 8) & 255,
        number & 255
      ].join(".");
    }

    function exactIpv4FromFilter(value = "") {
      const candidate = String(value || "").trim();
      if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(candidate)) return "";
      const octets = candidate.split(".").map(Number);
      if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return "";
      return octets.join(".");
    }

    function prefixLength(row) {
      return Number(row.dataset.subnet.replace("/", ""));
    }

    function prefixTotal(row) {
      return 2 ** (32 - prefixLength(row));
    }

    function broadcastAddress(row) {
      return numberToIp(ipToNumber(row.dataset.network) + prefixTotal(row) - 1);
    }

    function pageCountFor(row) {
      const prefix = prefixLength(row);
      return prefix < 24 ? 2 ** (24 - prefix) : 1;
    }

    function statusLabel(status) {
      if (status === "unavailable") return "Unavailable";
      return status.charAt(0).toUpperCase() + status.slice(1);
    }

    function statusPillClass(status) {
      return `status-${status}`;
    }

    function ipInSubnet(ip, row) {
      const start = ipToNumber(row.dataset.network);
      const end = start + prefixTotal(row) - 1;
      const value = ipToNumber(ip);
      return value >= start && value <= end;
    }

    function systemAddressRecord(ip, row) {
      if (ip === row.dataset.network) {
        return { status: "unavailable", label: "Network address", asset: "Network address", device: "Network address" };
      }
      if (ip === row.dataset.gateway) {
        return { status: "unavailable", label: "Gateway address", asset: "Gateway address", device: "Gateway address" };
      }
      if (ip === broadcastAddress(row)) {
        return { status: "unavailable", label: "Broadcast address", asset: "Broadcast address", device: "Broadcast address" };
      }
      return null;
    }

    function addressRecord(ip, row) {
      const systemRecord = systemAddressRecord(ip, row);
      if (systemRecord) return systemRecord;
      return currentAddressRecords()[ip] || {
        status: "available",
        asset: "-",
        device: "-"
      };
    }

    function activeIpamAllocationFilter() {
      return {
        assetQuery: (document.getElementById("ipam-asset")?.value || document.getElementById("ipam-asset-search")?.value || "").toLowerCase(),
        deviceType: (document.getElementById("ipam-device")?.value || document.getElementById("ipam-device-search")?.value || "").toLowerCase(),
        ipAddress: exactIpv4FromFilter(document.getElementById("ipam-network")?.value || "")
      };
    }

    function hasIpamAllocationFilter(filter = activeIpamAllocationFilter()) {
      return Boolean(filter.assetQuery || filter.deviceType || filter.ipAddress);
    }

    function deviceUsesNetwork(device, networkId) {
      if (!networkId) return false;
      if (device.networkId === networkId) return true;
      return (Array.isArray(device.interfaces) ? device.interfaces : []).some((item) => item.networkId === networkId);
    }

    function deviceMatchesIpamAllocationFilter(device, filter = activeIpamAllocationFilter()) {
      if (filter.assetQuery && !assetMatchesIpamQuery(findAsset(device.assetId), filter.assetQuery)) return false;
      if (!filter.deviceType) return true;
      const template = findDeviceTemplate(device.deviceTemplateId);
      const candidates = [device.equipment, template?.name, device.name]
        .filter(Boolean)
        .map((value) => value.toLowerCase());
      return candidates.some((value) => value === filter.deviceType || value.includes(filter.deviceType));
    }

    function filteredAllocationEntriesForRow(row, filter = activeIpamAllocationFilter()) {
      if (!row || !hasIpamAllocationFilter(filter)) return [];
      if (filter.ipAddress) {
        if (!ipInSubnet(filter.ipAddress, row)) return [];
        const matchedDevice = allocationDeviceForIp(filter.ipAddress);
        if ((filter.assetQuery || filter.deviceType) && (!matchedDevice || !deviceMatchesIpamAllocationFilter(matchedDevice, filter))) return [];
        return [{ ip: filter.ipAddress, record: addressRecord(filter.ipAddress, row) }];
      }
      const entries = new Map();
      appState.devices.forEach((device) => {
        if (!deviceMatchesIpamAllocationFilter(device, filter)) return;
        const addEntry = (ip, networkId = device.networkId, label = device.name) => {
          if (!ip || networkId !== row.dataset.id || !ipInSubnet(ip, row)) return;
          const key = `${ip}-${device.id}-${label}`;
          entries.set(key, {
            ip,
            record: {
              status: "used",
              label: "Used",
              asset: deviceAssetName(device),
              device: label,
              tenant: device.tenant,
              networkId,
              assetId: device.assetId,
              deviceId: device.id,
              equipment: device.equipment
            }
          });
        };
        addEntry(device.ip);
        (Array.isArray(device.interfaces) ? device.interfaces : []).forEach((item) => {
          if (item.ip === device.ip && (item.networkId || device.networkId) === device.networkId) return;
          addEntry(item.ip, item.networkId || device.networkId, item.deviceName || `${device.name} ${item.interfaceName || item.name || "interface"}`.trim());
        });
      });
      return [...entries.values()].sort((first, second) => ipToNumber(first.ip) - ipToNumber(second.ip));
    }

    function allocationRowHtml(ip, record, { canBulkAllocate = false, allowSelection = true, emptyColspan = 4 } = {}) {
      const label = record.label || statusLabel(record.status);
      const selectable = allowSelection && record.status !== "unavailable";
      const checkboxCell = canBulkAllocate
        ? `<td class="select-col allocation-select-col"><input type="checkbox" data-bulk-allocation-ip="${escapeHtml(ip)}" ${selectedBulkAllocationIps.has(ip) && selectable ? "checked" : ""} ${selectable ? "" : "disabled"} title="Select ${escapeHtml(ip)}"></td>`
        : "";
      if (!ip) {
        return `<tr><td colspan="${emptyColspan}">${escapeHtml(record.device || "No allocation records match the current filter.")}</td></tr>`;
      }
      return `
          <tr class="${record.status === "unavailable" ? "" : "assignable"} ${selectedBulkAllocationIps.has(ip) && selectable ? "selected-allocation" : ""}" data-ip="${escapeHtml(ip)}">
            ${checkboxCell}
            <td class="mono">${escapeHtml(ip)}</td>
            <td><span class="pill ${statusPillClass(record.status)}">${escapeHtml(label)}</span></td>
            <td>${escapeHtml(record.asset)}</td>
            <td>${escapeHtml(record.device)}</td>
          </tr>`;
    }

    function allocationStats(row) {
      const systemAddresses = new Set([row.dataset.network, row.dataset.gateway, broadcastAddress(row)]);
      const assignedCount = Object.entries(currentAddressRecords()).filter(([ip, record]) => {
        return ipInSubnet(ip, row) && !systemAddresses.has(ip) && record.status !== "available";
      }).length;
      const unavailableCount = systemAddresses.size;
      const total = prefixTotal(row);
      const availableCount = Math.max(0, total - unavailableCount - assignedCount);
      const prefixUtil = Math.round(((total - availableCount) / total) * 100);
      return { total, unavailableCount, assignedCount, availableCount, prefixUtil };
    }

    function isAssignableAllocationIp(ip, row = selectedNetworkRow()) {
      return Boolean(row && ip && ipInSubnet(ip, row) && !systemAddressRecord(ip, row));
    }

    function currentAllocationPageIps(row = selectedNetworkRow()) {
      if (!row) return [];
      const filter = activeIpamAllocationFilter();
      if (hasIpamAllocationFilter(filter)) {
        return filteredAllocationEntriesForRow(row, filter)
          .map((entry) => entry.ip)
          .filter((ip) => isAssignableAllocationIp(ip, row));
      }
      const totalAddresses = prefixTotal(row);
      const pageSize = prefixLength(row) > 24 ? totalAddresses : 256;
      const firstAddressNumber = ipToNumber(row.dataset.network) + (allocationPageIndex * pageSize);
      const lastAddressNumber = Math.min(ipToNumber(row.dataset.network) + totalAddresses - 1, firstAddressNumber + pageSize - 1);
      const ips = [];
      for (let value = firstAddressNumber; value <= lastAddressNumber; value += 1) {
        const ip = numberToIp(value);
        if (isAssignableAllocationIp(ip, row)) ips.push(ip);
      }
      return ips;
    }

    function allocationIpsBetween(firstIp, secondIp, row = selectedNetworkRow()) {
      if (!row || !isAssignableAllocationIp(firstIp, row) || !isAssignableAllocationIp(secondIp, row)) return [];
      const start = Math.min(ipToNumber(firstIp), ipToNumber(secondIp));
      const end = Math.max(ipToNumber(firstIp), ipToNumber(secondIp));
      const filter = activeIpamAllocationFilter();
      if (hasIpamAllocationFilter(filter)) {
        return currentAllocationPageIps(row).filter((ip) => {
          const value = ipToNumber(ip);
          return value >= start && value <= end;
        });
      }
      const ips = [];
      for (let value = start; value <= end; value += 1) {
        const ip = numberToIp(value);
        if (isAssignableAllocationIp(ip, row)) ips.push(ip);
      }
      return ips;
    }

    function pruneSelectedAllocationIps(row = selectedNetworkRow()) {
      const filter = activeIpamAllocationFilter();
      if (hasIpamAllocationFilter(filter)) {
        const visibleIps = new Set(currentAllocationPageIps(row));
        selectedBulkAllocationIps = new Set([...selectedBulkAllocationIps].filter((ip) => visibleIps.has(ip)));
        return;
      }
      selectedBulkAllocationIps = new Set([...selectedBulkAllocationIps].filter((ip) => isAssignableAllocationIp(ip, row)));
    }

    function renderAllocationBulkActions(row = selectedNetworkRow()) {
      const canBulkAllocate = canUse("technologySpecialist") && Boolean(row);
      visibleBulkControls(".allocation-select-col", canBulkAllocate);
      pruneSelectedAllocationIps(row);
      const panel = document.getElementById("allocation-bulk-actions");
      const count = document.getElementById("allocation-bulk-count");
      if (panel) panel.hidden = !canBulkAllocate || selectedBulkAllocationIps.size === 0;
      if (count) count.textContent = `${selectedBulkAllocationIps.size} selected`;
      const pageIps = currentAllocationPageIps(row);
      const selectAll = document.getElementById("allocation-select-all");
      if (selectAll) {
        selectAll.checked = pageIps.length > 0 && pageIps.every((ip) => selectedBulkAllocationIps.has(ip));
        selectAll.indeterminate = pageIps.some((ip) => selectedBulkAllocationIps.has(ip)) && !selectAll.checked;
      }
    }

    function networkPrefixLength(network) {
      return Number(String(network.subnet || "/24").replace("/", ""));
    }

    function networkTotal(network) {
      return 2 ** (32 - networkPrefixLength(network));
    }

    function networkBroadcast(network) {
      return numberToIp(ipToNumber(network.network) + networkTotal(network) - 1);
    }

    function ipInNetwork(ip, network) {
      if (!ip || !network?.network) return false;
      const start = ipToNumber(network.network);
      const end = start + networkTotal(network) - 1;
      const value = ipToNumber(ip);
      return value >= start && value <= end;
    }

    function isSystemIpForNetwork(ip, network) {
      if (!network) return false;
      return [network.network, network.gateway, networkBroadcast(network)].includes(ip);
    }

    function nextAvailableIp(network, extraUsed = new Set()) {
      if (!network?.network || !isValidIp(network.network)) return "";
      const used = new Set([...Object.keys(currentAddressRecords()), ...extraUsed]);
      const start = ipToNumber(network.network);
      const end = start + networkTotal(network) - 1;
      for (let value = start; value <= end; value += 1) {
        const ip = numberToIp(value);
        if (!isSystemIpForNetwork(ip, network) && !used.has(ip)) return ip;
      }
      return "";
    }

    function availableIpOptionsHtml(networkId, selected = "", draftId = "") {
      const network = findNetwork(networkId);
      if (!network?.network) return `<option value="">Select VLAN / subnet first</option>`;
      const blocked = new Set(Object.keys(currentAddressRecords()));
      activeAssetDeviceDrafts.forEach((draft) => {
        if (draft.id !== draftId && draft.ip) blocked.add(draft.ip);
      });
      const start = ipToNumber(network.network);
      const end = start + networkTotal(network) - 1;
      const options = [];
      for (let value = start; value <= end; value += 1) {
        const ip = numberToIp(value);
        if (isSystemIpForNetwork(ip, network)) continue;
        if (blocked.has(ip) && ip !== selected) continue;
        options.push(`<option value="${escapeHtml(ip)}"${ip === selected ? " selected" : ""}>${escapeHtml(ip)}</option>`);
      }
      if (selected && !options.some((option) => option.includes(`value="${escapeHtml(selected)}"`))) {
        options.unshift(`<option value="${escapeHtml(selected)}" selected>${escapeHtml(selected)} unavailable</option>`);
      }
      return options.length ? options.join("") : `<option value="">No available IPs</option>`;
    }

    function deviceIpSelectOptionsHtml(networkId, selected = "", draftId = "") {
      const blankOption = `<option value=""${selected ? "" : " selected"}>Blank for no IP</option>`;
      const network = findNetwork(networkId);
      if (!network?.network) {
        const selectedOption = selected
          ? `<option value="${escapeHtml(selected)}" selected>${escapeHtml(selected)} unavailable</option>`
          : "";
        return `${blankOption}${selectedOption}`;
      }
      return `${blankOption}${availableIpOptionsHtml(networkId, selected, draftId)}`;
    }

    function assetDraftIpOptionsHtml(draft) {
      return `<option value="">Select IP</option>${availableIpOptionsHtml(draft.networkId, draft.ip, draft.id)}`;
    }

    function networkStats(network) {
      const total = networkTotal(network);
      const systemAddresses = new Set([network.network, network.gateway, networkBroadcast(network)].filter(Boolean));
      const allocated = new Set();
      Object.entries(currentAddressRecords()).forEach(([ip, record]) => {
        if ((record.networkId === network.id || ipInNetwork(ip, network)) && record.status !== "available" && !systemAddresses.has(ip)) {
          allocated.add(ip);
        }
      });
      const usableTotal = Math.max(1, total - systemAddresses.size);
      const usedCount = Math.min(usableTotal, allocated.size);
      return {
        total,
        usedCount,
        availableCount: Math.max(0, usableTotal - usedCount),
        prefixUtil: Math.round((usedCount / usableTotal) * 100)
      };
    }

    function networkUtilisation(network) {
      return networkStats(network).prefixUtil;
    }

    function utilisationCell(value) {
      const percent = Math.max(0, Math.min(100, Number(value) || 0));
      return `<span class="util"><span class="bar"><span style="width:${percent}%"></span><span class="bar-label">UTILISATION</span></span><strong>${percent}%</strong></span>`;
    }

    function assetNameComponent(name = "") {
      return String(name || "ASSET").trim().replace(/\s+/g, "").replace(/[^a-z0-9-]/gi, "").toUpperCase() || "ASSET";
    }

    function namingSafeComponent(name = "", fallback = "ITEM") {
      return String(name || fallback).trim().replace(/\s+/g, "").replace(/[^a-z0-9-]/gi, "").toUpperCase() || fallback;
    }

    function ipLastOctetPadded(ip = "") {
      const lastOctet = Number(String(ip).split(".").pop());
      return Number.isFinite(lastOctet) ? String(lastOctet).padStart(3, "0") : "000";
    }

    function resolveTemplateNaming(template = {}, objectType = "device") {
      const mode = normalisedNamingMode(template.namingMode);
      if (mode === "manualOnly") {
        return { pattern: "", source: "manualOnly", label: "Manual entry", warning: "Manual entry is selected." };
      }
      const rule = namingRuleById(template.namingRuleId);
      if (rule && rule.objectType === objectType) {
        return { pattern: rule.pattern, source: "standardRule", label: rule.label, rule };
      }
      const customPattern = String(template.customNamingPattern || "").trim();
      if (customPattern) {
        return { pattern: customPattern, source: "customPattern", label: "Custom pattern" };
      }
      const defaultRule = namingRuleById(defaultNamingRuleIds[objectType]);
      if (defaultRule) {
        return { pattern: defaultRule.pattern, source: "inherited", label: defaultRule.label, rule: defaultRule };
      }
      return { pattern: "", source: "missing", label: "Manual entry", warning: "Automatic pattern unavailable." };
    }

    function namingContextValues(context = {}) {
      const site = context.site || context.network?.site || defaultAssetSite();
      const assetType = namingSafeComponent(context.assetType || context.template?.asset || "ASSET", "ASSET");
      const asset = assetNameComponent(context.asset || context.assetName || assetType);
      const deviceTla = String(context.deviceTla || context.template?.tla || deriveDeviceTla(context.template?.name || context.device || "DEV")).replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "DEV";
      return {
        site,
        siteTla: siteTla(site),
        asset,
        assetType,
        model: namingSafeComponent(context.model || context.template?.model || "ROLE", "ROLE"),
        role: namingSafeComponent(context.role || context.model || context.template?.model || "ROLE", "ROLE"),
        device: namingSafeComponent(context.device || context.template?.name || "DEVICE", "DEVICE"),
        deviceTla,
        tla: deviceTla,
        version: deviceTla,
        ip: context.ip || "",
        ipLastOctet: ipLastOctetPadded(context.ip || ""),
        sequence: context.sequence || "001",
        vlan: context.vlan || context.network?.vlan || "",
        network: context.network?.network || "",
        tenant: context.network?.tenant || context.tenant || "",
        function: context.network?.function || context.function || "",
        application: context.network?.function || context.application || "",
        interface: namingSafeComponent(context.interface || "IFACE", "IFACE")
      };
    }

    function applyNamingPattern(pattern = "", context = {}) {
      const values = namingContextValues(context);
      let output = String(pattern || "").trim();
      output = output.replace(namingTokenPattern, (_, token) => {
        if (token.startsWith("sequence:")) {
          const width = Number(token.split(":")[1]);
          const sequence = String(values.sequence || "1").replace(/\D/g, "") || "1";
          return Number.isFinite(width) && width > 0 ? sequence.padStart(width, "0") : sequence;
        }
        const key = token[0]?.toLowerCase() + token.slice(1);
        return values[token] ?? values[key] ?? "";
      });
      output = output
        .replace(/VLANx/gi, values.vlan ? `VLAN${values.vlan}` : "VLAN")
        .replace(/\bSITE\b/g, values.siteTla)
        .replace(/\bASSETTYPE\b/g, values.assetType)
        .replace(/\bASSET\b/g, values.asset)
        .replace(/\bMODEL\b/g, values.model)
        .replace(/\bROLE\b/g, values.role)
        .replace(/\bDEVICE_TLA\b/g, values.deviceTla)
        .replace(/\bVERSION\b/g, values.version)
        .replace(/\bTLA\b/g, values.tla)
        .replace(/\bDEVICE\b/g, values.device)
        .replace(/\bAPPLICATION\b/g, values.application)
        .replace(/\bINTERFACE\b/g, values.interface)
        .replace(/IP#/gi, values.ipLastOctet);
      return output.replace(/\s+/g, " ").replace(/--+/g, "-").replace(/^-|-$/g, "").trim();
    }

    function uniqueGeneratedName(baseName = "", existingNames = new Set()) {
      if (!baseName) return "";
      let name = baseName;
      let index = 2;
      while (existingNames.has(name.toLowerCase())) {
        name = `${baseName} ${index}`;
        index += 1;
      }
      existingNames.add(name.toLowerCase());
      return name;
    }

    function assetNameForTemplate(template, existingNames = new Set(), site = "") {
      const fallback = String(template?.asset || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
      const acronym = String(template?.acronym || fallback || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
      return acronym ? `${acronym}-` : "";
    }

    function deviceNameForTemplate(template, network, existingNames = new Set(), assetName = "", site = "", ip = "") {
      const resolved = resolveTemplateNaming(template, "device");
      if (!resolved.pattern) return "";
      const deviceTla = String(template?.tla || deriveDeviceTla(template?.name)).replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "DEV";
      const baseName = applyNamingPattern(resolved.pattern, {
        template,
        network,
        site: site || network?.site || "",
        asset: assetName,
        device: template?.name || "Device",
        deviceTla,
        ip
      });
      return uniqueGeneratedName(baseName, existingNames);
    }

    function templateDeviceRowsHtml(rows = []) {
      const templateRows = rows.length ? rows : [{ deviceTemplateId: appState.deviceTemplates[0]?.id || "", vlan: "" }];
      return templateRows.map((row) => `
        <div class="asset-device-row template-device-row">
          <div class="field"><label>Device Type</label><select data-template-field="deviceTemplateId">${deviceTemplateOptionsHtml(row.deviceTemplateId)}</select></div>
          <div class="field"><label>Default VLAN</label><select data-template-field="vlan">${vlanNumberOptionsHtml(row.vlan || "")}</select></div>
          <label class="toggle-field template-device-imsi-toggle">
            <input type="checkbox" data-template-field="requiresImsi" ${row.requiresImsi ? "checked" : ""}>
            IMSI
          </label>
          <button class="btn danger" type="button" data-remove-template-row>Remove</button>
        </div>`).join("");
    }

    function templateRowsFromModal() {
      return [...modalBody.querySelectorAll(".template-device-row")].map((row) => ({
        deviceTemplateId: row.querySelector('[data-template-field="deviceTemplateId"]')?.value || "",
        vlan: row.querySelector('[data-template-field="vlan"]')?.value.trim() || "",
        requiresImsi: row.querySelector('[data-template-field="requiresImsi"]')?.checked || false
      })).filter((row) => row.deviceTemplateId);
    }

    function templateInterfaceRowsHtml(rows = []) {
      const interfaceRows = rows.length ? rows : [{ name: "BVI 1", vlan: "", description: "Management interface" }];
      return interfaceRows.map((row) => `
        <div class="asset-device-row template-interface-row">
          <div class="field"><label>Interface</label><input data-interface-field="name" value="${escapeHtml(row.name || "")}" placeholder="BVI 1"></div>
          <div class="field"><label>VLAN</label><input data-interface-field="vlan" value="${escapeHtml(row.vlan || "")}" placeholder="2098"></div>
          <div class="field"><label>Description</label><input data-interface-field="description" value="${escapeHtml(row.description || "")}" placeholder="Management SVI"></div>
          <button class="btn danger" type="button" data-remove-template-interface>Remove</button>
        </div>`).join("");
    }

    function templateInterfacesFromModal() {
      return [...modalBody.querySelectorAll(".template-interface-row")].map((row) => ({
        name: row.querySelector('[data-interface-field="name"]')?.value.trim() || "",
        vlan: row.querySelector('[data-interface-field="vlan"]')?.value.trim() || "",
        description: row.querySelector('[data-interface-field="description"]')?.value.trim() || ""
      })).filter((row) => row.name || row.vlan || row.description);
    }

    function setupTemplateInterfaceBuilder() {
      const builder = document.getElementById("template-interface-builder");
      if (!builder) return;
      builder.addEventListener("click", (event) => {
        if (event.target.closest("#add-template-interface-row")) {
          document.getElementById("template-interface-rows").insertAdjacentHTML("beforeend", templateInterfaceRowsHtml([{ name: "", vlan: "", description: "" }]));
        }
        const removeButton = event.target.closest("[data-remove-template-interface]");
        if (removeButton) {
          removeButton.closest(".template-interface-row")?.remove();
        }
      });
    }

    function setupTemplateDeviceBuilder() {
      const builder = document.getElementById("template-device-builder");
      if (!builder) return;
      builder.addEventListener("click", (event) => {
        if (event.target.closest("#add-template-device-row")) {
          document.getElementById("template-device-rows").insertAdjacentHTML("beforeend", templateDeviceRowsHtml([{ deviceTemplateId: appState.deviceTemplates[0]?.id || "", vlan: "" }]));
        }
        const removeButton = event.target.closest("[data-remove-template-row]");
        if (removeButton) {
          removeButton.closest(".template-device-row")?.remove();
        }
      });
    }

    function networkForSiteAndVlan(site, vlan, fallbackId = "") {
      const vlanNumber = String(vlan || "").trim();
      if (vlanNumber) {
        return appState.networks.find((network) => network.site === site && String(network.vlan) === vlanNumber) || null;
      }
      return findNetwork(fallbackId)
        || appState.networks.find((network) => network.site === site)
        || appState.networks[0];
    }

    function templateInterfaceRows(template) {
      return Array.isArray(template?.interfaces) ? template.interfaces.filter((item) => item?.name) : [];
    }

    function templateUsesInterfaceNetworking(template) {
      return templateInterfaceRows(template).length > 1;
    }

    function primaryInterfaceAssignment(rows, fallbackNetworkId = "", fallbackIp = "") {
      const row = rows.find((item) => item.networkId || item.ip) || rows[0] || {};
      const network = findNetwork(row.networkId || fallbackNetworkId);
      return {
        networkId: row.networkId || fallbackNetworkId || "",
        network,
        ip: row.ip || fallbackIp || "",
        tenant: row.tenant || network?.tenant || ""
      };
    }

    function interfaceNetworkForSite(item, site, fallbackNetworkId = "") {
      return String(item?.vlan || "").trim()
        ? networkForSiteAndVlan(site, item.vlan)
        : networkForSiteAndVlan(site, "", fallbackNetworkId);
    }

    function savedDeviceInterface(device, templateInterface, index) {
      const rows = Array.isArray(device?.interfaces) ? device.interfaces : [];
      return rows[index]
        || rows.find((item) => (item.interfaceName || item.name || "").toLowerCase() === String(templateInterface?.name || "").toLowerCase())
        || {};
    }

    function buildDraftInterfaceRows(template, device, site, draft, usedIps = new Set(), existingNames = new Set(), assetName = "") {
      const templateRows = templateInterfaceRows(template);
      if (templateRows.length <= 1) return [];
      const savedRows = Array.isArray(device?.interfaces) ? device.interfaces : [];
      const rowCount = Math.max(templateRows.length, savedRows.length);
      const primaryNetwork = findNetwork(draft.networkId);
      return Array.from({ length: rowCount }, (_, index) => {
        const item = templateRows[index] || savedRows[index] || {};
        const saved = savedRows[index] || savedDeviceInterface(device, item, index);
        const vlan = saved.vlan || item.vlan || "";
        const network = findNetwork(saved.networkId) || interfaceNetworkForSite({ ...item, vlan }, site, draft.networkId);
        const matchesPrimary = network?.id && network.id === draft.networkId
          || (vlan && primaryNetwork?.vlan && String(vlan) === String(primaryNetwork.vlan));
        const ip = saved.ip || (matchesPrimary ? draft.ip : nextAvailableIp(network, usedIps));
        if (!matchesPrimary && ip) usedIps.add(ip);
        return {
          interfaceName: saved.interfaceName || saved.name || item.name || item.interfaceName || `Interface ${index + 1}`,
          vlan,
          description: saved.description || item.description || "",
          networkId: network?.id || "",
          ip,
          deviceName: saved.deviceName || draft.name || ""
        };
      });
    }

    function primaryDraftInterfaceIndex(draft) {
      if (!Array.isArray(draft.interfaces) || !draft.interfaces.length) return -1;
      const matched = draft.interfaces.findIndex((item) => item.networkId && item.networkId === draft.networkId);
      return matched >= 0 ? matched : 0;
    }

    function syncPrimaryDraftInterface(draft) {
      if (!Array.isArray(draft.interfaces) || !draft.interfaces.length) return;
      const index = primaryDraftInterfaceIndex(draft);
      Object.assign(draft.interfaces[index], {
        networkId: draft.networkId || "",
        ip: draft.ip || "",
        deviceName: draft.name || ""
      });
    }

    function createAssetDeviceDraft(templateId, networkId, usedIps = new Set(), existingNames = new Set(), assetName = "", site = "", options = {}) {
      const template = findDeviceTemplate(templateId) || appState.deviceTemplates[0];
      const network = findNetwork(networkId);
      const ip = nextAvailableIp(network, usedIps);
      if (ip) usedIps.add(ip);
      assetDeviceDraftCounter += 1;
      const draft = {
        id: `draft-${assetDeviceDraftCounter}`,
        templateId: template?.id || "",
        networkId: network?.id || "",
        ip,
        name: deviceNameForTemplate(template, network, existingNames, assetName, site || network?.site || "", ip),
        manualName: false,
        equipment: template?.name || "Unknown",
        model: "",
        tenant: network?.tenant || "",
        function: network?.function || template?.name || "",
        requiresImsi: Boolean(options.requiresImsi || deviceTemplateRequiresImsi(template)),
        imsi: "",
        firmware: targetFirmwareForDevice({ model: "", equipment: template?.name || "Unknown" })
      };
      draft.interfaces = buildDraftInterfaceRows(template, null, site || network?.site || "", draft, usedIps, existingNames, assetName);
      return draft;
    }

    function draftInterfaceUsedIps(excludeDraftId = "") {
      const usedIps = new Set();
      activeAssetDeviceDrafts.forEach((draft) => {
        if (draft.id === excludeDraftId) return;
        if (draft.ip) usedIps.add(draft.ip);
        (draft.interfaces || []).forEach((item) => {
          if (item.ip) usedIps.add(item.ip);
        });
      });
      return usedIps;
    }

    function createDraftInterfaceRow(draft, site) {
      const template = findDeviceTemplate(draft.templateId);
      const templateRows = templateInterfaceRows(template);
      const existingNames = new Set((draft.interfaces || []).map((item) => String(item.interfaceName || "").toLowerCase()).filter(Boolean));
      const nextTemplateRow = templateRows.find((item) => !existingNames.has(String(item.name || "").toLowerCase()));
      const index = (draft.interfaces || []).length;
      const source = nextTemplateRow || { name: `Interface ${index + 1}`, vlan: "", description: "" };
      const network = interfaceNetworkForSite(source, site, draft.networkId) || findNetwork(draft.networkId);
      const usedIps = draftInterfaceUsedIps(draft.id);
      if (draft.ip) usedIps.add(draft.ip);
      (draft.interfaces || []).forEach((item) => {
        if (item.ip) usedIps.add(item.ip);
      });
      return {
        interfaceName: source.name || `Interface ${index + 1}`,
        vlan: source.vlan || "",
        description: source.description || "",
        networkId: network?.id || draft.networkId || "",
        ip: nextAvailableIp(network, usedIps) || "",
        deviceName: draft.name || ""
      };
    }

    function buildAssetDeviceDrafts(templateId, site, assetName = "") {
      const template = findAssetTemplate(templateId) || appState.assetTemplates[0];
      const usedIps = new Set();
      const existingNames = new Set();
      const fallbackNetworkId = defaultAssetNetworkId(site);
      return assetTemplateDeviceRows(template).map((row) => {
        const network = networkForSiteAndVlan(site, row.vlan, fallbackNetworkId);
        return createAssetDeviceDraft(row.deviceTemplateId, network?.id || "", usedIps, existingNames, assetName, site, { requiresImsi: row.requiresImsi });
      });
    }

    function deviceTemplateForDevice(device) {
      const equipment = String(device?.equipment || "").toLowerCase();
      return findDeviceTemplate(device?.deviceTemplateId)
        || appState.deviceTemplates.find((template) => template.name.toLowerCase() === equipment)
        || null;
    }

    function deviceTemplateUsageCount(template) {
      return appState.devices.filter((device) => deviceTemplateForDevice(device)?.id === template?.id).length;
    }

    function existingDeviceDraft(device, asset, fallbackNetworkId = "") {
      const template = deviceTemplateForDevice(device);
      const network = findNetwork(device.networkId) || findNetwork(fallbackNetworkId);
      const draft = {
        id: `device-${device.id}`,
        deviceId: device.id,
        templateId: template?.id || device.deviceTemplateId || "",
        networkId: network?.id || fallbackNetworkId,
        ip: device.ip || "",
        name: device.name || "",
        manualName: true,
        equipment: device.equipment || template?.name || "Unknown",
        model: device.model || "",
        tenant: device.tenant || network?.tenant || "",
        function: device.function || network?.function || template?.name || "",
        requiresImsi: Boolean(device.requiresImsi || deviceTemplateRequiresImsi(template)),
        imsi: normaliseImsi(device.imsi || ""),
        firmware: targetFirmwareForDevice({ model: device.model || "", equipment: device.equipment || template?.name || "Unknown" })
      };
      draft.interfaces = buildDraftInterfaceRows(template, device, asset?.site || device.site || network?.site || "", draft, new Set(), new Set(), asset?.name || "");
      return draft;
    }

    function buildAssetEditDeviceDrafts(asset, templateId, site, assetName = "") {
      const linkedDevices = appState.devices.filter((device) => device.assetId === asset.id);
      const fallbackNetworkId = findNetwork(asset.networkId)?.id || defaultAssetNetworkId(site);
      const drafts = linkedDevices.map((device) => existingDeviceDraft(device, asset, fallbackNetworkId));
      const template = findAssetTemplate(templateId);
      if (!template) return drafts;
      const requiresImsiByTemplate = new Map(assetTemplateDeviceRows(template).map((row) => [row.deviceTemplateId, Boolean(row.requiresImsi)]));
      drafts.forEach((draft) => {
        if (requiresImsiByTemplate.get(draft.templateId)) draft.requiresImsi = true;
      });
      if (!drafts.length) return buildAssetDeviceDrafts(templateId, site, assetName);

      const usedIps = new Set(drafts.map((draft) => draft.ip).filter(Boolean));
      const existingNames = new Set(drafts.map((draft) => draft.name.toLowerCase()).filter(Boolean));
      const actualTemplateIds = new Set(drafts.map((draft) => draft.templateId).filter(Boolean));
      const actualEquipment = new Set(drafts.map((draft) => String(draft.equipment || "").toLowerCase()).filter(Boolean));
      assetTemplateDeviceRows(template).forEach((row) => {
        const deviceTemplate = findDeviceTemplate(row.deviceTemplateId);
        if (!deviceTemplate) return;
        if (actualTemplateIds.has(deviceTemplate.id) || actualEquipment.has(deviceTemplate.name.toLowerCase())) return;
        const network = networkForSiteAndVlan(site, row.vlan, fallbackNetworkId);
        drafts.push(createAssetDeviceDraft(row.deviceTemplateId, network?.id || "", usedIps, existingNames, assetName, site, { requiresImsi: row.requiresImsi }));
      });
      return drafts;
    }

    function refreshDraftDeviceNames(assetName = fieldValue("name"), site = fieldValue("site") || defaultAssetSite(), force = false) {
      const existingNames = new Set();
      activeAssetDeviceDrafts.forEach((draft) => {
        if (draft.manualName && !force) {
          if (draft.name) existingNames.add(draft.name.toLowerCase());
          return;
        }
        const template = findDeviceTemplate(draft.templateId);
        const network = findNetwork(draft.networkId);
        draft.name = deviceNameForTemplate(template, network, existingNames, assetName, site, draft.ip);
        syncPrimaryDraftInterface(draft);
      });
    }

    function syncAssetDraftRows() {
      modalBody.querySelectorAll("[data-draft-id]").forEach((row) => {
        const draft = activeAssetDeviceDrafts.find((item) => item.id === row.dataset.draftId);
        if (!draft) return;
        const templateField = row.querySelector('[data-draft-field="templateId"]');
        const networkField = row.querySelector('[data-draft-field="networkId"]');
        const ipField = row.querySelector('[data-draft-field="ip"]');
        if (templateField) draft.templateId = templateField.value;
        if (networkField) draft.networkId = networkField.value || "";
        if (ipField) draft.ip = ipField.value.trim() || "";
        draft.model = row.querySelector('[data-draft-field="model"]')?.value.trim() || "";
        const nameInput = row.querySelector('[data-draft-field="name"]');
        draft.name = nameInput?.value.trim() || "";
        const imsiInput = row.querySelector('[data-draft-field="imsi"]');
        if (imsiInput) {
          imsiInput.value = normaliseImsi(imsiInput.value);
          draft.imsi = imsiInput.value;
        }
        draft.manualName = nameInput?.dataset.manualName === "true" || draft.manualName || false;
        const interfaceRows = [...row.querySelectorAll("[data-draft-interface-index]")];
        if (interfaceRows.length) {
          const nextInterfaces = Array.isArray(draft.interfaces) ? [...draft.interfaces] : [];
          interfaceRows.forEach((interfaceRow) => {
            const index = Number(interfaceRow.dataset.draftInterfaceIndex);
            nextInterfaces[index] = {
              interfaceName: interfaceRow.querySelector('[data-interface-field="interfaceName"]')?.value.trim() || "",
              vlan: interfaceRow.dataset.interfaceVlan || "",
              description: interfaceRow.dataset.interfaceDescription || "",
              networkId: interfaceRow.querySelector('[data-interface-field="networkId"]')?.value || "",
              ip: interfaceRow.querySelector('[data-interface-field="ip"]')?.value.trim() || "",
              deviceName: draft.name || ""
            };
          });
          draft.interfaces = nextInterfaces.filter(Boolean);
          if (!networkField || !ipField) {
            const primaryInterface = draft.interfaces[primaryDraftInterfaceIndex(draft)] || draft.interfaces[0];
            if (!networkField) draft.networkId = primaryInterface?.networkId || "";
            if (!ipField) draft.ip = primaryInterface?.ip || "";
          }
        }
        const template = findDeviceTemplate(draft.templateId);
        const network = findNetwork(draft.networkId);
        draft.equipment = template?.name || draft.equipment || "Unknown";
        draft.requiresImsi = Boolean(draft.requiresImsi || deviceTemplateRequiresImsi(template));
        draft.tenant = network?.tenant || draft.tenant || "";
        draft.function = network?.function || draft.function || template?.name || "";
        draft.firmware = targetFirmwareForDevice({ model: draft.model || "", equipment: template?.name || draft.equipment || "Unknown" });
        syncPrimaryDraftInterface(draft);
      });
    }

    function assetDraftInterfaceRowsHtml(draft, site) {
      const template = findDeviceTemplate(draft.templateId);
      const rows = Array.isArray(draft.interfaces) && draft.interfaces.length
        ? draft.interfaces
        : buildDraftInterfaceRows(template, null, site, draft, new Set(), new Set(), fieldValue("name"));
      const templateHasMultipleInterfaces = templateInterfaceRows(template).length > 1;
      if (rows.length <= 1 && !templateHasMultipleInterfaces) return "";
      draft.interfaces = rows;
      syncPrimaryDraftInterface(draft);
      return `
          <div class="asset-device-interface-rows">
            <div class="asset-device-interface-toolbar">
              <strong>Interfaces</strong>
              <button class="btn compact" type="button" data-add-draft-interface="${escapeHtml(draft.id)}">Add Interface</button>
            </div>
            ${rows.map((item, index) => ({ item, index })).map(({ item, index }) => {
              return `
            <div class="asset-device-interface-row" data-draft-interface-index="${index}" data-interface-vlan="${escapeHtml(item.vlan || "")}" data-interface-description="${escapeHtml(item.description || "")}">
              <div class="field interface-name-field">
                <label>Interface Name</label>
                <input data-interface-field="interfaceName" value="${escapeHtml(item.interfaceName || `Interface ${index + 1}`)}" placeholder="Interface name">
              </div>
              <div class="field">
                <label>VLAN / CIDR subnet</label>
                <select data-interface-field="networkId">${networkOptionsHtml(item.networkId, site, true)}</select>
              </div>
              <div class="field">
                <label>IP address</label>
                <select data-interface-field="ip">${assetDraftIpOptionsHtml({ ...draft, id: `${draft.id}-interface-${index}`, networkId: item.networkId, ip: item.ip })}</select>
              </div>
              <div class="asset-device-interface-actions">
                <button class="btn danger" type="button" data-remove-draft-interface="${escapeHtml(draft.id)}" data-interface-index="${index}">Remove</button>
              </div>
            </div>`;
            }).join("")}
          </div>`;
    }

    function serialiseDraftInterfaces(draft) {
      if (!Array.isArray(draft.interfaces) || draft.interfaces.length <= 1) return [];
      syncPrimaryDraftInterface(draft);
      return draft.interfaces.map((item, index) => ({
        interfaceName: item.interfaceName || `Interface ${index + 1}`,
        vlan: item.vlan || "",
        description: item.description || "",
        networkId: item.networkId || "",
        ip: item.ip || "",
        deviceName: item.deviceName || draft.name || ""
      }));
    }

    function draftRequiresImsi(draft) {
      return deviceRequiresImsi({
        network: findNetwork(draft.networkId),
        template: findDeviceTemplate(draft.templateId),
        value: draft.imsi || "",
        requiresImsi: draft.requiresImsi,
        interfaces: draft.interfaces || []
      });
    }

    function assetDraftImsiFieldHtml(draft) {
      if (!draftRequiresImsi(draft)) return `<div class="asset-device-imsi-spacer" aria-hidden="true"></div>`;
      return `
          <div class="field asset-device-imsi-field">
            <label>IMSI</label>
            <input data-draft-field="imsi" inputmode="numeric" pattern="[0-9]*" maxlength="18" value="${escapeHtml(normaliseImsi(draft.imsi || ""))}" placeholder="505510500000245">
          </div>`;
    }

    function validateSecondaryDraftInterfaces(draft, seenIps, assetId = "") {
      const primaryIndex = primaryDraftInterfaceIndex(draft);
      const rows = serialiseDraftInterfaces(draft).filter((item, index) => index !== primaryIndex);
      for (const item of rows) {
        if (!item.ip && !item.networkId && !item.interfaceName) continue;
        const network = findNetwork(item.networkId);
        if (!item.networkId || !network) return `${item.interfaceName} needs a VLAN / CIDR subnet.`;
        if (!item.ip) continue;
        if (!isValidIp(item.ip)) return `${item.ip} is not a valid IPv4 address.`;
        if (!ipInNetwork(item.ip, network)) return `${item.ip} is outside ${networkLabel(network)}.`;
        if (isSystemIpForNetwork(item.ip, network)) return `${item.ip} is the network, gateway, or broadcast address and cannot be allocated.`;
        if (seenIps.has(item.ip) || ipUsedByOtherDevice(item.ip, { assetId, deviceId: draft.deviceId || "" })) return `${item.ip} is already used or duplicated in this asset.`;
        seenIps.add(item.ip);
      }
      return "";
    }

    function renderAssetDeviceBuilder() {
      const rows = document.getElementById("asset-device-rows");
      if (!rows) return;
      const site = fieldValue("site") || defaultAssetSite();
      const selectedTemplate = findAssetTemplate(fieldValue("assetTemplateId"));
      const templateMismatches = templateMismatchesForDrafts(activeAssetDeviceDrafts, selectedTemplate, site);
      rows.innerHTML = activeAssetDeviceDrafts.length ? `${deviceModelDatalistHtml("asset-device-model-options")}${activeAssetDeviceDrafts.map((draft) => {
        const issue = draftDeviceIpIssue(draft);
        const networkIssue = issue.includes("Network") || issue.includes("VRF missing") ? issue : "";
        const ipIssue = issue && !networkIssue ? issue : "";
        const templateMismatch = templateMismatches.get(draft.id) || {};
        const templateIssue = templateMismatch.templateIssue || "";
        const networkTemplateIssue = templateMismatch.networkIssue || "";
        const hasTemplateMismatch = templateIssue || networkTemplateIssue;
        const editDeviceAction = `<button class="btn" type="button" data-edit-draft-device="${escapeHtml(draft.id)}">Edit Device</button>`;
        const interfaceRowsHtml = assetDraftInterfaceRowsHtml(draft, site);
        const networkAndIpFields = interfaceRowsHtml ? "" : `
          <div class="field${violationFieldClass(networkIssue)}${templateMismatchFieldClass(networkTemplateIssue)}">
            <label>VLAN / CIDR subnet${violationInfo(networkIssue)}${templateMismatchInfo(networkTemplateIssue)}</label>
            <select data-draft-field="networkId">${networkOptionsHtml(draft.networkId, site, true)}</select>
          </div>
          <div class="field${violationFieldClass(ipIssue)}">
            <label>IP address${violationInfo(ipIssue)}</label>
            <select data-draft-field="ip">${assetDraftIpOptionsHtml(draft)}</select>
          </div>`;
        const nameField = `
          <div class="field">
            <label>Device name</label>
            <input data-draft-field="name" data-manual-name="${draft.manualName ? "true" : "false"}" value="${escapeHtml(draft.name)}" placeholder="Device name">
          </div>`;
        const imsiField = assetDraftImsiFieldHtml(draft);
        return `
        <div class="asset-device-row${hasTemplateMismatch ? " template-mismatch-row" : ""}${interfaceRowsHtml ? " multi-interface-device-row" : ""}" data-draft-id="${escapeHtml(draft.id)}">
          <div class="field${templateMismatchFieldClass(templateIssue)}">
            <label>Device Type${templateMismatchInfo(templateIssue)}</label>
            <select data-draft-field="templateId">${deviceTemplateOptionsHtml(draft.templateId, !draft.templateId, site)}</select>
          </div>
          <div class="field">
            <label>Device Model</label>
            <input data-draft-field="model" list="asset-device-model-options" value="${escapeHtml(draft.model || "")}" placeholder="Device model">
          </div>
          ${interfaceRowsHtml ? `${nameField}${imsiField}` : `${networkAndIpFields}${nameField}${imsiField}`}
          <div class="asset-device-actions">
            ${editDeviceAction}
            <button class="btn danger" type="button" data-remove-draft="${escapeHtml(draft.id)}">Remove</button>
          </div>
          ${interfaceRowsHtml}
        </div>`;
      }).join("")}` : `<div class="empty-state">No devices in this asset yet.</div>`;
    }

    function updateDraftTemplateOrNetwork(draftId, changedField) {
      const draft = activeAssetDeviceDrafts.find((item) => item.id === draftId);
      if (!draft) return;
      const template = findDeviceTemplate(draft.templateId);
      const network = findNetwork(draft.networkId);
      if (changedField === "templateId") {
        const existingNames = new Set(activeAssetDeviceDrafts.filter((item) => item.id !== draft.id).map((item) => item.name.toLowerCase()));
        draft.manualName = false;
        draft.name = deviceNameForTemplate(template, network, existingNames, fieldValue("name"), fieldValue("site") || defaultAssetSite(), draft.ip);
        draft.equipment = template?.name || "Unknown";
        draft.requiresImsi = Boolean(draft.requiresImsi || deviceTemplateRequiresImsi(template));
        draft.firmware = targetFirmwareForDevice({ model: draft.model || "", equipment: template?.name || "Unknown" });
        draft.interfaces = buildDraftInterfaceRows(template, null, fieldValue("site") || defaultAssetSite(), draft, new Set(activeAssetDeviceDrafts.filter((item) => item.id !== draft.id).map((item) => item.ip).filter(Boolean)), existingNames, fieldValue("name"));
      }
      if (changedField === "networkId") {
        const usedIps = new Set(activeAssetDeviceDrafts.filter((item) => item.id !== draft.id).map((item) => item.ip).filter(Boolean));
        draft.ip = nextAvailableIp(network, usedIps);
        draft.tenant = network?.tenant || "";
        draft.function = network?.function || template?.name || "";
        if (!draft.manualName) {
          const existingNames = new Set(activeAssetDeviceDrafts.filter((item) => item.id !== draft.id).map((item) => item.name.toLowerCase()));
          draft.name = deviceNameForTemplate(template, network, existingNames, fieldValue("name"), fieldValue("site") || defaultAssetSite(), draft.ip);
        }
      }
      syncPrimaryDraftInterface(draft);
    }

    function setupAssetBuilder({ asset = null } = {}) {
      const builder = document.getElementById("asset-device-builder");
      if (!builder) return;
      const siteSelect = modalBody.querySelector('[data-field="site"]');
      const templateSelect = modalBody.querySelector('[data-field="assetTemplateId"]');
      const assetNameInput = modalBody.querySelector('[data-field="name"]');
      const currentSite = () => siteSelect?.value || asset?.site || defaultAssetSite();
      const currentAssetName = () => assetNameInput?.value || asset?.name || "";
      const refreshAssetTemplateOptions = () => {
        if (!templateSelect) return;
        templateSelect.innerHTML = assetTemplateOptionsHtml(templateSelect.value, true, currentSite());
      };
      const buildDrafts = () => asset
        ? buildAssetEditDeviceDrafts(asset, templateSelect?.value || "", currentSite(), currentAssetName())
        : buildAssetDeviceDrafts(templateSelect?.value || "", currentSite(), currentAssetName());
      const buildDraftsForSelectionChange = () => asset && templateSelect?.value
        ? buildAssetDeviceDrafts(templateSelect.value, currentSite(), currentAssetName())
        : buildDrafts();
      const syncAssetNameFromTemplate = () => {
        if (asset || !assetNameInput || assetNameInput.dataset.manualName === "true") return;
        const template = findAssetTemplate(templateSelect?.value);
        if (!template) return;
        const generatedName = assetNameForTemplate(template, new Set(appState.assets.map((item) => item.name.toLowerCase())), currentSite());
        if (generatedName) {
          assetNameInput.value = generatedName;
          assetNameInput.placeholder = generatedName;
        } else {
          assetNameInput.placeholder = "Asset name";
        }
      };
      syncAssetNameFromTemplate();
      activeAssetDeviceDrafts = buildDrafts();
      renderAssetDeviceBuilder();

      siteSelect?.addEventListener("change", () => {
        refreshAssetTemplateOptions();
        syncAssetNameFromTemplate();
        activeAssetDeviceDrafts = buildDraftsForSelectionChange();
        renderAssetDeviceBuilder();
      });

      templateSelect?.addEventListener("change", () => {
        syncAssetNameFromTemplate();
        if (asset) {
          syncAssetDraftRows();
        } else {
          activeAssetDeviceDrafts = buildDraftsForSelectionChange();
        }
        renderAssetDeviceBuilder();
      });

      assetNameInput?.addEventListener("input", () => {
        assetNameInput.dataset.manualName = "true";
        syncAssetDraftRows();
        refreshDraftDeviceNames(assetNameInput.value, siteSelect?.value || defaultAssetSite());
        renderAssetDeviceBuilder();
      });

      builder.addEventListener("click", (event) => {
        const editDeviceButton = event.target.closest("[data-edit-draft-device]");
        if (editDeviceButton) {
          syncAssetDraftRows();
          openDraftDeviceEditor(editDeviceButton.dataset.editDraftDevice);
          return;
        }
        const removeButton = event.target.closest("[data-remove-draft]");
        if (removeButton) {
          syncAssetDraftRows();
          activeAssetDeviceDrafts = activeAssetDeviceDrafts.filter((draft) => draft.id !== removeButton.dataset.removeDraft);
          renderAssetDeviceBuilder();
          return;
        }
        const addInterfaceButton = event.target.closest("[data-add-draft-interface]");
        if (addInterfaceButton) {
          syncAssetDraftRows();
          const draft = activeAssetDeviceDrafts.find((item) => item.id === addInterfaceButton.dataset.addDraftInterface);
          if (draft) {
            draft.interfaces = Array.isArray(draft.interfaces) ? draft.interfaces : [];
            draft.interfaces.push(createDraftInterfaceRow(draft, currentSite()));
            syncPrimaryDraftInterface(draft);
            renderAssetDeviceBuilder();
          }
          return;
        }
        const removeInterfaceButton = event.target.closest("[data-remove-draft-interface]");
        if (removeInterfaceButton) {
          syncAssetDraftRows();
          const draft = activeAssetDeviceDrafts.find((item) => item.id === removeInterfaceButton.dataset.removeDraftInterface);
          if (draft) {
            const index = Number(removeInterfaceButton.dataset.interfaceIndex);
            draft.interfaces = (draft.interfaces || []).filter((_, itemIndex) => itemIndex !== index);
            if (!draft.interfaces.length) draft.interfaces.push(createDraftInterfaceRow(draft, currentSite()));
            const primary = draft.interfaces[0];
            draft.networkId = primary?.networkId || draft.networkId || "";
            draft.ip = primary?.ip || draft.ip || "";
            syncPrimaryDraftInterface(draft);
            renderAssetDeviceBuilder();
          }
          return;
        }
        if (event.target.closest("#add-asset-device-row")) {
          syncAssetDraftRows();
          const usedIps = new Set(activeAssetDeviceDrafts.map((draft) => draft.ip).filter(Boolean));
          const existingNames = new Set(activeAssetDeviceDrafts.map((draft) => draft.name.toLowerCase()).filter(Boolean));
          activeAssetDeviceDrafts.push(createAssetDeviceDraft(appState.deviceTemplates[0]?.id || "", defaultAssetNetworkId(siteSelect?.value || defaultAssetSite()), usedIps, existingNames, assetNameInput?.value || "", siteSelect?.value || defaultAssetSite()));
          renderAssetDeviceBuilder();
        }
      });

      builder.addEventListener("input", (event) => {
        const field = event.target.closest("[data-draft-field]");
        const row = field?.closest("[data-draft-id]");
        if (event.target.closest("[data-interface-field]")) {
          syncAssetDraftRows();
          return;
        }
        if (field?.dataset.draftField === "name") {
          field.dataset.manualName = "true";
          const draft = activeAssetDeviceDrafts.find((item) => item.id === row?.dataset.draftId);
          if (draft) draft.manualName = true;
        }
        syncAssetDraftRows();
      });
      builder.addEventListener("change", (event) => {
        const interfaceField = event.target.closest("[data-interface-field]");
        if (interfaceField) {
          syncAssetDraftRows();
          const draftRow = interfaceField.closest("[data-draft-id]");
          const draft = activeAssetDeviceDrafts.find((item) => item.id === draftRow?.dataset.draftId);
          if (draft && !draft.manualName && (interfaceField.dataset.interfaceField === "ip" || interfaceField.dataset.interfaceField === "networkId")) {
            const existingNames = new Set(activeAssetDeviceDrafts.filter((item) => item.id !== draft.id).map((item) => item.name.toLowerCase()));
            draft.name = deviceNameForTemplate(findDeviceTemplate(draft.templateId), findNetwork(draft.networkId), existingNames, assetNameInput?.value || "", siteSelect?.value || defaultAssetSite(), draft.ip);
            syncPrimaryDraftInterface(draft);
          }
          renderAssetDeviceBuilder();
          return;
        }
        const field = event.target.closest("[data-draft-field]");
        if (!field) return;
        const row = field.closest("[data-draft-id]");
        syncAssetDraftRows();
        if (field.dataset.draftField === "templateId" || field.dataset.draftField === "networkId") {
          updateDraftTemplateOrNetwork(row.dataset.draftId, field.dataset.draftField);
          renderAssetDeviceBuilder();
        }
        if (field.dataset.draftField === "ip") {
          const draft = activeAssetDeviceDrafts.find((item) => item.id === row.dataset.draftId);
          if (draft && !draft.manualName) {
            const existingNames = new Set(activeAssetDeviceDrafts.filter((item) => item.id !== draft.id).map((item) => item.name.toLowerCase()));
            draft.name = deviceNameForTemplate(findDeviceTemplate(draft.templateId), findNetwork(draft.networkId), existingNames, assetNameInput?.value || "", siteSelect?.value || defaultAssetSite(), draft.ip);
          }
          renderAssetDeviceBuilder();
        }
      });
    }

    function setupDeviceBuilder(scope = modalBody) {
      const networkSelect = scope.querySelector('[data-field="networkId"]');
      const ipInput = scope.querySelector('[data-field="ip"]');
      const ipSelect = ipInput?.tagName === "SELECT" ? ipInput : null;
      const ipOptions = ipSelect || scope.querySelector(`#${ipInput?.getAttribute("list") || "manual-device-ip-options"}`);
      const templateSelect = scope.querySelector('[data-field="deviceTemplateId"]');
      const equipmentSelect = scope.querySelector('[data-field="equipment"]');
      const nameInput = scope.querySelector('[data-field="name"]');
      const assetSelect = scope.querySelector('[data-field="assetId"]');
      const siteSelect = scope.querySelector('[data-field="site"]');
      const modelInput = scope.querySelector('[data-field="model"]');
      const tenantSelect = scope.querySelector('[data-field="tenant"]');
      const functionInput = scope.querySelector('[data-field="function"]');
      const firmwareInput = scope.querySelector('[data-field="targetFirmware"]');
      const imsiInput = scope.querySelector('[data-field="imsi"]');
      const interfaceEditor = scope.querySelector("#device-interface-editor");
      const primaryNetworkFields = scope.querySelector("[data-primary-network-fields]");
      if (!networkSelect || !ipInput) return;
      const deviceNameIsManual = () => nameInput?.dataset.manualName === "true";
      if (nameInput) {
        nameInput.dataset.manualName = nameInput.value.trim() ? "true" : "false";
        nameInput.dataset.autoGeneratedName = "";
      }

      const selectedTemplate = () => {
        const byId = findDeviceTemplate(templateSelect?.value);
        const byEquipment = appState.deviceTemplates.find((template) => template.name === equipmentSelect?.value);
        return byId || byEquipment || null;
      };

      const selectedTemplateUsesInterfaces = () => templateUsesInterfaceNetworking(selectedTemplate());

      const selectedDeviceSite = () => {
        return siteSelect?.value
          || findAsset(assetSelect?.value || "")?.site
          || findNetwork(networkSelect.value)?.site
          || defaultAssetSite();
      };

      const updatePrimaryFieldVisibility = () => {
        if (primaryNetworkFields) primaryNetworkFields.hidden = selectedTemplateUsesInterfaces();
      };

      const refreshTargetFirmware = () => {
        const template = selectedTemplate();
        if (firmwareInput) firmwareInput.value = targetFirmwareForDevice({ model: modelInput?.value || "", equipment: template?.name || "Unknown" });
      };

      const setIpControlValue = (value) => {
        if (!ipInput) return;
        if (ipSelect && value && ![...ipSelect.options].some((option) => option.value === value)) {
          ipSelect.insertAdjacentHTML("afterbegin", `<option value="${escapeHtml(value)}" selected>${escapeHtml(value)} unavailable</option>`);
        }
        ipInput.value = value || "";
        if (ipSelect) syncSearchableSelectDisplay(ipSelect);
      };

      const refreshSiteScopedOptions = ({ reset = false } = {}) => {
        if (!siteSelect) return;
        const site = selectedDeviceSite();
        if (assetSelect) {
          const previousAssetId = reset ? "" : assetSelect.value;
          assetSelect.innerHTML = assetOptionsHtml(previousAssetId, site);
          assetSelect.value = [...assetSelect.options].some((option) => option.value === previousAssetId) ? previousAssetId : "";
          syncSearchableSelectDisplay(assetSelect);
        }
        const previousNetworkId = reset ? "" : networkSelect.value;
        const fallbackNetworkId = defaultAssetNetworkId(site);
        networkSelect.innerHTML = networkOptionsHtml(previousNetworkId || fallbackNetworkId, site);
        networkSelect.value = [...networkSelect.options].some((option) => option.value === previousNetworkId)
          ? previousNetworkId
          : fallbackNetworkId;
        syncSearchableSelectDisplay(networkSelect);
        if (templateSelect?.tagName === "SELECT") {
          const previousTemplateId = templateSelect.value;
          templateSelect.innerHTML = deviceTemplateOptionsHtml(previousTemplateId, false, site);
          templateSelect.value = [...templateSelect.options].some((option) => option.value === previousTemplateId)
            ? previousTemplateId
            : (templateSelect.options[0]?.value || "");
          syncSearchableSelectDisplay(templateSelect);
        }
      };

      const refreshFromNetwork = () => {
        const network = findNetwork(networkSelect.value);
        const previousIp = ipInput.value;
        if (ipOptions) {
          ipOptions.innerHTML = ipSelect
            ? deviceIpSelectOptionsHtml(networkSelect.value, previousIp, activeEditId || "manual-device")
            : availableIpOptionsHtml(networkSelect.value, previousIp, "manual-device");
        }
        setIpControlValue(previousIp);
        if (network) {
          if (tenantSelect) tenantSelect.value = network.tenant;
          if (functionInput && !functionInput.value) functionInput.value = network.function || "";
        }
        syncDeviceImsiField(scope, selectedTemplate(), network?.id || networkSelect.value);
      };

      const refreshInterfaceRowControls = (row, { preserveIp = true } = {}) => {
        if (!row) return;
        const networkControl = row.querySelector('[data-interface-field="networkId"]');
        const ipControl = row.querySelector('[data-interface-field="ip"]');
        const tenantControl = row.querySelector('[data-interface-field="tenant"]');
        const previousIp = preserveIp ? (ipControl?.value || "") : "";
        const network = findNetwork(networkControl?.value || row.dataset.interfaceNetworkId || "");
        row.dataset.interfaceNetworkId = network?.id || "";
        row.dataset.interfaceVlan = network?.vlan || "";
        if (tenantControl) tenantControl.value = network?.tenant || "";
        if (ipControl?.tagName === "SELECT") {
          ipControl.innerHTML = deviceIpSelectOptionsHtml(network?.id || "", previousIp, activeEditId || "manual-device");
          if (previousIp && ![...ipControl.options].some((option) => option.value === previousIp)) {
            ipControl.insertAdjacentHTML("afterbegin", `<option value="${escapeHtml(previousIp)}" selected>${escapeHtml(previousIp)} unavailable</option>`);
          }
          ipControl.value = previousIp;
          syncSearchableSelectDisplay(ipControl);
        } else if (ipControl) {
          ipControl.value = previousIp;
        }
      };

      const refreshInterfaceControls = () => {
        interfaceEditor?.querySelectorAll("[data-device-interface-index]").forEach((row) => refreshInterfaceRowControls(row));
      };

      const syncPrimaryFromInterfaceRows = () => {
        if (!selectedTemplateUsesInterfaces()) return;
        const assignment = primaryInterfaceAssignment(interfaceValuesFromEditor(interfaceEditor), networkSelect.value, ipInput.value);
        if (assignment.networkId) networkSelect.value = assignment.networkId;
        setIpControlValue(assignment.ip || "");
        if (tenantSelect) tenantSelect.value = assignment.tenant || "";
        if (functionInput && assignment.network?.function) functionInput.value = assignment.network.function;
        syncDeviceImsiField(scope, selectedTemplate(), assignment.networkId || networkSelect.value);
      };

      const currentDeviceForInterfaces = (interfaces = interfaceValuesFromEditor(interfaceEditor)) => {
        const template = selectedTemplate();
        const assignment = templateUsesInterfaceNetworking(template)
          ? primaryInterfaceAssignment(interfaces, networkSelect.value, ipInput.value)
          : null;
        return {
          id: activeEditId || "new-device",
          name: nameInput?.value || "",
          equipment: template?.name || equipmentSelect?.value || "Unknown",
          deviceTemplateId: template?.id || "",
          assetId: assetSelect?.value || "",
          site: selectedDeviceSite() || assignment?.network?.site || findNetwork(networkSelect.value)?.site || defaultAssetSite(),
          networkId: assignment?.networkId || networkSelect.value,
          ip: assignment?.ip || ipInput.value,
          interfaces
        };
      };

      const renderDeviceInterfaces = () => {
        if (!interfaceEditor) return;
        const template = selectedTemplate();
        const device = currentDeviceForInterfaces();
        interfaceEditor.innerHTML = deviceInterfaceEditorRowsHtml(device, template);
        updatePrimaryFieldVisibility();
        enhanceSearchableSelects(interfaceEditor);
        refreshInterfaceControls();
        syncPrimaryFromInterfaceRows();
        syncDeviceImsiField(scope, template, device.networkId);
      };

      const refreshFromTemplate = () => {
        const template = selectedTemplate();
        const network = findNetwork(networkSelect.value);
        if (!template) return;
        if (nameInput && !deviceNameIsManual()) {
          const existingNames = new Set(appState.devices.map((device) => device.name.toLowerCase()));
          const asset = findAsset(assetSelect?.value || "");
          const generatedName = deviceNameForTemplate(template, network, existingNames, asset?.name || "", asset?.site || network?.site || selectedDeviceSite(), ipInput.value);
          nameInput.value = generatedName;
          nameInput.dataset.autoGeneratedName = generatedName;
          nameInput.placeholder = generatedName || "Device name";
        }
        if (templateSelect && templateSelect.tagName === "INPUT") templateSelect.value = template.id;
        if (equipmentSelect && appState.deviceTemplates.some((item) => item.name === equipmentSelect.value)) {
          equipmentSelect.value = template.name;
        }
        refreshTargetFirmware();
        renderDeviceInterfaces();
        syncDeviceImsiField(scope, template, networkSelect.value);
      };

      refreshSiteScopedOptions();
      refreshFromNetwork();
      refreshFromTemplate();
      updatePrimaryFieldVisibility();
      enhanceSearchableSelects(scope);
      syncDeviceImsiField(scope, selectedTemplate(), networkSelect.value);
      networkSelect.addEventListener("change", () => {
        if (functionInput) functionInput.value = "";
        refreshFromNetwork();
        refreshFromTemplate();
      });
      templateSelect?.addEventListener("change", () => {
        if (nameInput && !deviceNameIsManual()) nameInput.value = "";
        refreshFromTemplate();
      });
      equipmentSelect?.addEventListener("change", () => {
        const template = appState.deviceTemplates.find((item) => item.name === equipmentSelect.value);
        if (templateSelect && templateSelect.tagName === "INPUT") templateSelect.value = template?.id || "";
        refreshFromTemplate();
      });
      assetSelect?.addEventListener("change", () => {
        if (nameInput && !deviceNameIsManual()) nameInput.value = "";
        refreshFromTemplate();
      });
      siteSelect?.addEventListener("change", () => {
        if (nameInput && !deviceNameIsManual()) nameInput.value = "";
        if (functionInput) functionInput.value = "";
        refreshSiteScopedOptions({ reset: true });
        refreshFromNetwork();
        refreshFromTemplate();
      });
      ipInput.addEventListener("change", () => {
        if (nameInput && !deviceNameIsManual()) nameInput.value = "";
        refreshFromTemplate();
      });
      nameInput?.addEventListener("input", () => {
        const value = nameInput.value.trim();
        nameInput.dataset.manualName = value && value !== (nameInput.dataset.autoGeneratedName || "") ? "true" : "false";
      });
      modelInput?.addEventListener("input", refreshTargetFirmware);
      modelInput?.addEventListener("change", refreshTargetFirmware);
      imsiInput?.addEventListener("input", () => {
        imsiInput.value = normaliseImsi(imsiInput.value);
        syncDeviceImsiField(scope, selectedTemplate(), networkSelect.value);
      });
      interfaceEditor?.addEventListener("input", (event) => {
        const row = event.target.closest("[data-device-interface-index]");
        const isPrimaryRow = row?.dataset.interfaceNetworkId === networkSelect.value;
        if (isPrimaryRow && event.target.closest('[data-interface-field="ip"]')) {
          setIpControlValue(event.target.value);
        }
        if (event.target.closest("[data-interface-field]")) {
          syncPrimaryFromInterfaceRows();
        }
      });
      interfaceEditor?.addEventListener("change", (event) => {
        const row = event.target.closest("[data-device-interface-index]");
        const field = event.target.closest("[data-interface-field]");
        if (!row || !field) return;
        if (field.dataset.interfaceField === "networkId") refreshInterfaceRowControls(row, { preserveIp: false });
        if (field.dataset.interfaceField === "ip") refreshInterfaceRowControls(row);
        syncPrimaryFromInterfaceRows();
      });
      interfaceEditor?.addEventListener("click", (event) => {
        const addButton = event.target.closest("[data-add-device-interface]");
        if (addButton) {
          const rows = interfaceValuesFromEditor(interfaceEditor);
          const index = rows.length;
          const network = findNetwork(networkSelect.value);
          rows.push({
            interfaceName: `Interface ${index + 1}`,
            vlan: network?.vlan || "",
            description: "",
            networkId: network?.id || networkSelect.value || "",
            ip: "",
            tenant: network?.tenant || "",
            deviceName: nameInput?.value || ""
          });
          interfaceEditor.innerHTML = deviceInterfaceEditorRowsHtml(currentDeviceForInterfaces(rows), selectedTemplate());
          enhanceSearchableSelects(interfaceEditor);
          refreshInterfaceControls();
          syncPrimaryFromInterfaceRows();
          return;
        }
        const removeButton = event.target.closest("[data-remove-device-interface]");
        if (removeButton) {
          const row = removeButton.closest("[data-device-interface-index]");
          row?.remove();
          [...interfaceEditor.querySelectorAll("[data-device-interface-index]")].forEach((item, index) => {
            item.dataset.deviceInterfaceIndex = String(index);
            const fallbackName = item.querySelector('[data-interface-field="interfaceName"]');
            if (fallbackName && !fallbackName.value.trim()) fallbackName.value = `Interface ${index + 1}`;
          });
          syncPrimaryFromInterfaceRows();
        }
      });
    }

    function currentTemplateNamingDraft(objectType = "device", sourceTemplate = {}) {
      const mode = fieldValue("namingMode") || "inherited";
      const patternField = modalBody.querySelector('[data-field="customNamingPattern"]');
      const customNamingPattern = mode === "customPattern"
        ? (patternField?.value || "")
        : (sourceTemplate.customNamingPattern || "");
      return {
        ...sourceTemplate,
        namingMode: mode,
        namingRuleId: fieldValue("namingRuleId"),
        customNamingPattern,
        allowManualOverride: modalBody.querySelector('[data-field="allowManualOverride"]')?.checked !== false
      };
    }

    function templateNamingContext(objectType = "device") {
      if (objectType === "asset") {
        return {
          site: defaultAssetSite(),
          assetType: fieldValue("asset") || "Asset",
          model: fieldValue("model") || "Role"
        };
      }
      return {
        site: defaultAssetSite(),
        asset: "ASSET",
        device: fieldValue("name") || "Device",
        deviceTla: fieldValue("tla") || deriveDeviceTla(fieldValue("name") || "Device"),
        ip: "10.50.10.3",
        network: appState.networks[0]
      };
    }

    function tenantPillClass(name) {
      if (name === "LTE") return "blue";
      if (name === "EnergyOPS") return "amber";
      return "";
    }

    function renderTenantPills(tenancies) {
      return `<span class="pill-list">${tenancies.map((tenant) => `<span class="pill ${tenantPillClass(tenant)}">${escapeHtml(tenant)}</span>`).join("")}</span>`;
    }

    function assetTenantOptions() {
      return [...new Set(filterByAllowedSite(appState.assets)
        .flatMap((asset) => asset.tenancies || [])
        .filter(Boolean))]
        .sort((first, second) => first.localeCompare(second));
    }

    function tenancyFilterLabel(filterKey) {
      return ["ipam", "manage-network"].includes(filterKey) ? "All tenants" : "All tenancies";
    }

    function tenancyOptions(filterKey) {
      if (filterKey === "asset") return assetTenantOptions();
      const rowValues = filterKey === "device"
        ? filterByAllowedSite(appState.devices).map((device) => device.tenant)
        : filterByAllowedSite(appState.networks).map((network) => network.tenant);
      return [...new Set(rowValues.filter(Boolean))].sort((first, second) => first.localeCompare(second));
    }

    function selectedTenancyFilters(filterKey) {
      return [...document.querySelectorAll(`[data-${filterKey}-tenant-filter]:checked`)].map((input) => input.value);
    }

    function clearTenancyFilters(filterKey) {
      document.querySelectorAll(`[data-${filterKey}-tenant-filter]:checked`).forEach((input) => {
        input.checked = false;
      });
      updateTenancyFilterLabel(filterKey);
      setTenancyFilterOpen(filterKey, false);
    }

    function selectedAssetTenantFilters() {
      return selectedTenancyFilters("asset");
    }

    function selectedIpamTenantFilters() {
      return selectedTenancyFilters("ipam");
    }

    function selectedDeviceTenantFilters() {
      return selectedTenancyFilters("device");
    }

    function selectedManageNetworkTenantFilters() {
      return selectedTenancyFilters("manage-network");
    }

    function updateTenancyFilterLabel(filterKey) {
      const toggle = document.getElementById(`${filterKey}-tenancy-toggle`);
      if (!toggle) return;
      const selected = selectedTenancyFilters(filterKey);
      const defaultLabel = tenancyFilterLabel(filterKey);
      toggle.textContent = selected.length ? `${selected.length} selected` : defaultLabel;
      toggle.title = selected.length ? selected.join(", ") : defaultLabel;
    }

    function refreshTenancyFilterOptions(filterKey) {
      const menu = document.getElementById(`${filterKey}-tenancy-options`);
      if (!menu) return;
      const previous = new Set(selectedTenancyFilters(filterKey));
      const tenants = tenancyOptions(filterKey);
      const visibleTenants = tenants.slice(0, DROPDOWN_VISIBLE_OPTION_LIMIT);
      const limitNotice = tenants.length > DROPDOWN_VISIBLE_OPTION_LIMIT
        ? `<div class="combo-option-limit">${escapeHtml(DROPDOWN_LIMIT_MESSAGE)}</div>`
        : "";
      menu.innerHTML = tenants.length ? visibleTenants.map((tenant) => `
        <label class="multi-filter-option" role="option">
          <input type="checkbox" value="${escapeHtml(tenant)}" data-${filterKey}-tenant-filter ${previous.has(tenant) ? "checked" : ""}>
          <span>${escapeHtml(tenant)}</span>
        </label>`).join("") + limitNotice : `<div class="combo-option-empty">No tenancies</div>`;
      updateTenancyFilterLabel(filterKey);
    }

    function refreshAllTenancyFilterOptions() {
      ["asset", "ipam", "device", "manage-network"].forEach(refreshTenancyFilterOptions);
    }

    function renderNetworkRows() {
      const body = document.getElementById("network-table-body");
      body.innerHTML = filterByAllowedSite(appState.networks).sort((first, second) => networkUtilisation(second) - networkUtilisation(first)).map((network) => {
        const utilisation = networkUtilisation(network);
        const networkViolation = networkHasMissingVrf(network);
        return `
        <tr class="${network.id === selectedNetworkId ? "selected" : ""} ${networkViolation ? "violation-row" : ""}" tabindex="0"
          data-id="${escapeHtml(network.id)}"
          data-site="${escapeHtml(network.site)}"
          data-tenant="${escapeHtml(network.tenant)}"
          data-vrf="${escapeHtml(network.vrf)}"
          data-network="${escapeHtml(network.network)}"
          data-subnet="${escapeHtml(network.subnet)}"
          data-gateway="${escapeHtml(network.gateway)}"
          data-vlan="${escapeHtml(network.vlan)}"
          data-vlan-name="${escapeHtml(network.vlanName)}"
          data-function="${escapeHtml(network.function)}"
          data-util="${escapeHtml(utilisation)}"
          data-apn="${escapeHtml(network.apn)}">
          <td>${escapeHtml(network.vlan)}</td>
          <td class="mono">${escapeHtml(network.network)}</td>
          <td class="mono">${escapeHtml(subnetMaskFromPrefix(network.subnet))}</td>
          <td>${escapeHtml(network.vlanName)}</td>
            <td>${network.tenant ? renderTenantPills([network.tenant]) : "-"}</td>
            <td>${utilisationCell(utilisation)}</td>
          <td class="details-cell filter-action-cell"><button class="btn table-filter-clear" type="button" data-details>DETAILS</button></td>
        </tr>`;
      }).join("");
    }

    function renderTenants() {
      document.getElementById("manage-tenants-body").innerHTML = appState.tenants.map((tenant) => {
        return `
          <tr class="clickable-row" tabindex="0" data-edit-tenant="${escapeHtml(tenant.id)}">
            <td>${escapeHtml(tenantDisplayName(tenant))}</td>
            <td>${escapeHtml(tenant.name)}</td>
            <td>${escapeHtml(tenant.description)}</td>
            <td class="filter-action-cell"></td>
          </tr>`;
      }).join("");
    }

    function renderManageSites() {
      document.getElementById("manage-sites-body").innerHTML = appState.sites.map((site) => {
        return `
          <tr class="clickable-row" tabindex="0" data-edit-site="${escapeHtml(site.id)}">
            <td>${escapeHtml(site.name)}</td>
            <td>${escapeHtml(site.tla || siteTla(site.name))}</td>
            <td>${escapeHtml(site.description || "-")}</td>
            <td class="filter-action-cell"></td>
          </tr>`;
      }).join("");
    }

    function renderVrfs() {
      const vrfs = withVrfDefaults(appState).vrfs.filter((vrf) => {
        const site = vrf.site || siteForVrf(vrf.name, appState.networks) || "";
        return siteIsAllowed(site);
      }).map((vrf) => {
        const networkCount = appState.networks.filter((network) => network.vrf === vrf.name).length;
        const site = vrf.site || siteForVrf(vrf.name, appState.networks) || "-";
        const id = vrf.id || vrfId(vrf.name);
        return { id, networkCount, site, vrf };
      }).sort((first, second) => {
        const direction = manageVrfNetworkSortDirection === "asc" ? 1 : -1;
        const networkDifference = direction * (first.networkCount - second.networkCount);
        return networkDifference || first.vrf.name.localeCompare(second.vrf.name);
      });
      const sortButton = document.getElementById("manage-vrf-network-sort");
      if (sortButton) {
        sortButton.dataset.sortDirection = manageVrfNetworkSortDirection;
        sortButton.textContent = `Networks ${manageVrfNetworkSortDirection === "asc" ? "↑" : "↓"}`;
        sortButton.title = manageVrfNetworkSortDirection === "asc" ? "Sort network count lowest to highest" : "Sort network count highest to lowest";
      }
      selectedBulkVrfIds = new Set([...selectedBulkVrfIds].filter((id) => vrfs.some((vrf) => vrf.id === id)));
      document.getElementById("manage-vrfs-body").innerHTML = vrfs.map(({ id, networkCount, site, vrf }) => {
        return `
          <tr class="clickable-row" tabindex="0" data-edit-vrf="${escapeHtml(vrf.name)}">
            <td class="select-col"><input type="checkbox" data-bulk-vrf-id="${escapeHtml(id)}" ${selectedBulkVrfIds.has(id) ? "checked" : ""}></td>
            <td>${escapeHtml(vrf.name)}</td>
            <td>${escapeHtml(vrf.description || "")}</td>
            <td>${networkCount}</td>
            <td class="filter-action-cell"></td>
          </tr>`;
      }).join("");
      const selectAll = document.getElementById("vrf-select-all");
      if (selectAll) {
        const ids = vrfs.map((vrf) => vrf.id);
        selectAll.checked = ids.length > 0 && ids.every((id) => selectedBulkVrfIds.has(id));
        selectAll.indeterminate = ids.some((id) => selectedBulkVrfIds.has(id)) && !selectAll.checked;
      }
      renderBulkActions();
    }

    function renderManageNetworks() {
      const networks = filterByAllowedSite(appState.networks)
        .sort((first, second) => {
          const direction = manageNetworkUtilSortDirection === "asc" ? 1 : -1;
          return direction * (networkUtilisation(first) - networkUtilisation(second));
        });
      const sortButton = document.getElementById("manage-network-util-sort");
      if (sortButton) {
        sortButton.dataset.sortDirection = manageNetworkUtilSortDirection;
        sortButton.textContent = `Utilisation ${manageNetworkUtilSortDirection === "asc" ? "↑" : "↓"}`;
        sortButton.title = manageNetworkUtilSortDirection === "asc" ? "Sort utilisation lowest to highest" : "Sort utilisation highest to lowest";
      }
      selectedBulkNetworkIds = new Set([...selectedBulkNetworkIds].filter((id) => networks.some((network) => network.id === id)));
      document.getElementById("manage-networks-body").innerHTML = networks.map((network) => `
        <tr class="clickable-row ${networkHasMissingVrf(network) ? "violation-row" : ""}" tabindex="0" data-edit-network="${escapeHtml(network.id)}">
          <td class="select-col"><input type="checkbox" data-bulk-network-id="${escapeHtml(network.id)}" ${selectedBulkNetworkIds.has(network.id) ? "checked" : ""}></td>
          <td>${escapeHtml(network.vlan)}</td>
          <td class="mono">${escapeHtml(network.network)}</td>
          <td class="mono">${escapeHtml(network.subnet)}</td>
          <td>${escapeHtml(network.tenant)}</td>
          <td>${escapeHtml(network.vrf || "")}</td>
          <td>${escapeHtml(network.vlanName)}</td>
          <td>${escapeHtml(network.apn && network.apn !== "-" ? network.apn : "")}</td>
          <td>${utilisationCell(networkUtilisation(network))}</td>
          <td class="filter-action-cell"></td>
        </tr>`).join("");
      const selectAll = document.getElementById("network-select-all");
      if (selectAll) {
        const ids = networks.map((network) => network.id);
        selectAll.checked = ids.length > 0 && ids.every((id) => selectedBulkNetworkIds.has(id));
        selectAll.indeterminate = ids.some((id) => selectedBulkNetworkIds.has(id)) && !selectAll.checked;
      }
      renderBulkActions();
    }

    function renderManageAssets() {
      refreshTemplateSiteHeaders();
      document.getElementById("manage-assets-body").innerHTML = sortedByLabel(appState.assetTemplates, assetTemplateLabel).map((template) => `
          <tr class="clickable-row" tabindex="0" data-edit-asset-template="${escapeHtml(template.id)}">
            <td>${escapeHtml(template.asset)}</td>
            <td>${escapeHtml(template.model)}</td>
            <td>${escapeHtml(template.acronym || "-")}</td>
            <td>${assetTemplateUsageCount(template)}</td>
            <td class="template-site-cell">${templateSiteControlsHtml("asset", template)}</td>
        </tr>`).join("");
    }

    function renderManageDevices() {
      refreshTemplateSiteHeaders();
      document.getElementById("manage-devices-body").innerHTML = sortedByLabel(appState.deviceTemplates).map((template) => `
        <tr class="clickable-row" tabindex="0" data-edit-device-template="${escapeHtml(template.id)}">
          <td>${escapeHtml(template.name)}</td>
          <td>${escapeHtml(template.description || "-")}</td>
          <td>${escapeHtml(template.tla || deriveDeviceTla(template.name))}</td>
          <td>${deviceTemplateUsageCount(template)}</td>
          <td class="template-site-cell">${templateSiteControlsHtml("device", template)}</td>
        </tr>`).join("");
    }

    function visibleBulkControls(selector, visible) {
      document.querySelectorAll(selector).forEach((item) => {
        item.hidden = !visible;
      });
    }

    function bulkIdsBetween(selector, datasetKey, firstId, secondId) {
      const ids = [...document.querySelectorAll(selector)]
        .map((checkbox) => checkbox.dataset[datasetKey])
        .filter(Boolean);
      const firstIndex = ids.indexOf(firstId);
      const secondIndex = ids.indexOf(secondId);
      if (firstIndex < 0 || secondIndex < 0) return [];
      const start = Math.min(firstIndex, secondIndex);
      const end = Math.max(firstIndex, secondIndex);
      return ids.slice(start, end + 1);
    }

    function updateBulkControlOptions() {
      const assetSite = document.getElementById("asset-bulk-site");
      if (assetSite) assetSite.innerHTML = siteOptionsHtml(effectiveSiteFilter() || defaultAssetSite());
      const deviceSite = document.getElementById("device-bulk-site");
      if (deviceSite) deviceSite.innerHTML = `${roleHasAllSites() ? `<option value="">Leave Site</option>` : ""}${siteOptionsHtml(effectiveSiteFilter() || defaultAssetSite())}`;
      const deviceAsset = document.getElementById("device-bulk-asset");
      if (deviceAsset) deviceAsset.innerHTML = `<option value="">Leave Asset</option><option value="__unassigned">Unassigned</option>${sortedByLabel(filterByAllowedSite(appState.assets)).map((asset) => `<option value="${escapeHtml(asset.id)}">${escapeHtml(asset.name)}</option>`).join("")}`;
    }

    function renderBulkActions() {
      const isRaptorAdmin = canUse("technologySuperAdmin");
      visibleBulkControls("#view-assets .select-col, #view-devices .select-col, #manage-vrfs .select-col, #manage-networks .select-col", isRaptorAdmin);
      updateBulkControlOptions();

      selectedBulkAssetIds = new Set([...selectedBulkAssetIds].filter((id) => appState.assets.some((asset) => asset.id === id)));
      selectedBulkDeviceIds = new Set([...selectedBulkDeviceIds].filter((id) => appState.devices.some((device) => device.id === id)));
      selectedBulkNetworkIds = new Set([...selectedBulkNetworkIds].filter((id) => appState.networks.some((network) => network.id === id)));
      const vrfIds = new Set(withVrfDefaults(appState).vrfs.map((vrf) => vrf.id || vrfId(vrf.name)));
      selectedBulkVrfIds = new Set([...selectedBulkVrfIds].filter((id) => vrfIds.has(id)));

      const assetPanel = document.getElementById("asset-bulk-actions");
      const devicePanel = document.getElementById("device-bulk-actions");
      const networkPanel = document.getElementById("network-bulk-actions");
      const vrfPanel = document.getElementById("vrf-bulk-actions");
      const activeManageTab = document.querySelector("[data-manage-tab].active")?.dataset.manageTab || "";
      const selectedByArea = {
        assets: selectedBulkAssetIds.size,
        devices: selectedBulkDeviceIds.size,
        networks: activeManageTab === "networks" ? selectedBulkNetworkIds.size : 0,
        vrfs: activeManageTab === "vrfs" ? selectedBulkVrfIds.size : 0
      };
      if (assetPanel) {
        assetPanel.hidden = !isRaptorAdmin || selectedBulkAssetIds.size === 0;
        document.getElementById("asset-bulk-count").textContent = `${selectedBulkAssetIds.size} selected`;
      }
      if (devicePanel) {
        devicePanel.hidden = !isRaptorAdmin || selectedBulkDeviceIds.size === 0;
        document.getElementById("device-bulk-count").textContent = `${selectedBulkDeviceIds.size} selected`;
      }
      if (networkPanel) {
        networkPanel.hidden = !isRaptorAdmin || activeManageTab !== "networks" || selectedBulkNetworkIds.size === 0;
        document.getElementById("network-bulk-count").textContent = `${selectedBulkNetworkIds.size} selected`;
      }
      if (vrfPanel) {
        vrfPanel.hidden = !isRaptorAdmin || activeManageTab !== "vrfs" || selectedBulkVrfIds.size === 0;
        document.getElementById("vrf-bulk-count").textContent = `${selectedBulkVrfIds.size} selected`;
      }
      document.querySelectorAll("[data-hide-when-selected]").forEach((button) => {
        const actionFor = button.dataset.actionFor || "";
        const modal = button.dataset.modal || "";
        const area = modal === "asset" ? "assets"
          : modal === "device" ? "devices"
          : actionFor === "networks" ? "networks"
          : actionFor === "vrfs" ? "vrfs"
          : "";
        if (!area) return;
        button.classList.toggle("selection-hidden", Boolean(selectedByArea[area]));
      });
    }

    function renderManageFirmware() {
      document.getElementById("manage-firmware-body").innerHTML = firmwareModelRows().map((row) => `
        <tr class="clickable-row" tabindex="0"${row.hasTarget ? ` data-edit-firmware="${escapeHtml(row.id)}"` : ` data-create-firmware-model="${escapeHtml(row.model)}"`}>
          <td>${escapeHtml(row.model)}</td>
          <td>${escapeHtml(row.version)}</td>
          <td>${escapeHtml(row.count)}</td>
          <td class="filter-action-cell"></td>
        </tr>`).join("");
    }

    function renderManageRoles() {
      const body = document.getElementById("manage-roles-body");
      if (!body) return;
      appState.rbac = normaliseRbac(appState.rbac);
      body.innerHTML = appState.rbac.mappings.map((mapping) => `
        <tr class="clickable-row" tabindex="0" data-edit-role-map="${escapeHtml(mapping.id)}">
          <td>${escapeHtml(mapping.scopeLabel || mapping.scope)}</td>
          <td>${escapeHtml(roleLabel(mapping.roleId))}</td>
          <td>${escapeHtml(mapping.groupName || "-")}</td>
          <td>${escapeHtml(mapping.groupObjectId || "TBC")}</td>
          <td>${escapeHtml(mapping.authSource || "AD / Entra ID")}</td>
          <td>${escapeHtml(mapping.status || "Planned")}</td>
        </tr>`).join("");
    }

    function assetDisplayStatus(asset) {
      const issue = assetIpIssue(asset);
      const status = issue ? "Violation" : "Valid";
      const pillClass = issue ? "red" : "";
      return { issue, status, pillClass };
    }

    function assetSearchText(asset) {
      const relatedDevices = appState.devices.filter((device) => device.assetId === asset.id);
      const deviceIps = relatedDevices.flatMap((device) => {
        const interfaceIps = Array.isArray(device.interfaces)
          ? device.interfaces.map((item) => item.ip)
          : [];
        return [device.ip, ...interfaceIps];
      });
      return [
        asset.id,
        asset.name,
        ...deviceIps
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
    }

    function renderAssets() {
      const body = document.getElementById("asset-table-body");
      const nameFilter = document.getElementById("asset-name").value.toLowerCase();
      const typeFilter = document.getElementById("asset-type").value;
      const tenantFilters = selectedAssetTenantFilters();
      const statusFilter = document.getElementById("asset-status")?.value || "";
      const deviceCountsByAssetId = new Map();
      appState.devices.forEach((device) => {
        if (!device.assetId) return;
        deviceCountsByAssetId.set(device.assetId, (deviceCountsByAssetId.get(device.assetId) || 0) + 1);
      });
      const deviceCountForAsset = (asset) => deviceCountsByAssetId.get(asset.id) || 0;
      const filteredAssets = appState.assets.filter((asset) => {
        const displayStatus = assetDisplayStatus(asset).status;
        const displayType = assetInventoryTypeDisplay(asset);
        const assetTenancies = asset.tenancies || [];
        const matchesGlobalSite = siteIsAllowed(asset.site);
        const matchesName = !nameFilter || assetSearchText(asset).includes(nameFilter);
        const matchesType = !typeFilter || typeFilter === "All types" || displayType === typeFilter;
        const matchesTenancy = !tenantFilters.length || tenantFilters.some((tenant) => assetTenancies.includes(tenant));
        const matchesStatus = !statusFilter || displayStatus === statusFilter;
        return matchesGlobalSite && matchesName && matchesType && matchesTenancy && matchesStatus;
      });
      const visibleAssets = assetDeviceSortDirection
        ? [...filteredAssets].sort((first, second) => {
          const direction = assetDeviceSortDirection === "asc" ? 1 : -1;
          const deviceDifference = direction * (deviceCountForAsset(first) - deviceCountForAsset(second));
          return deviceDifference || alphabeticalCompare(first.name, second.name);
        })
        : sortedByLabel(filteredAssets);
      const sortButton = document.getElementById("asset-device-sort");
      if (sortButton) {
        sortButton.dataset.sortDirection = assetDeviceSortDirection;
        sortButton.setAttribute("aria-pressed", assetDeviceSortDirection ? "true" : "false");
        sortButton.setAttribute("aria-label", assetDeviceSortDirection === "asc" ? "Sort asset device count lowest to highest" : "Sort asset device count highest to lowest");
        sortButton.title = assetDeviceSortDirection === "asc" ? "Sort device count lowest to highest" : "Sort device count highest to lowest";
      }
      selectedBulkAssetIds = new Set([...selectedBulkAssetIds].filter((id) => visibleAssets.some((asset) => asset.id === id)));
      if (!visibleAssets.some((asset) => asset.id === lastBulkAssetId)) lastBulkAssetId = "";
      if (!visibleAssets.some((asset) => asset.id === selectedAssetId)) {
        selectedAssetId = visibleAssets[0]?.id || "";
      }
      body.innerHTML = visibleAssets.map((asset) => {
        const deviceCount = deviceCountForAsset(asset);
        const { issue, status, pillClass } = assetDisplayStatus(asset);
        const displayType = assetInventoryTypeDisplay(asset);
        return `
          <tr class="js-asset-row clickable-row ${asset.id === selectedAssetId ? "selected" : ""} ${issue ? "violation-row" : ""}" tabindex="0" data-asset-id="${escapeHtml(asset.id)}" data-site="${escapeHtml(asset.site)}">
            <td class="select-col"><input type="checkbox" data-bulk-asset-id="${escapeHtml(asset.id)}" ${selectedBulkAssetIds.has(asset.id) ? "checked" : ""}></td>
            <td><strong>${escapeHtml(asset.name)}</strong></td>
            <td>${escapeHtml(displayType)}</td>
            <td>${renderTenantPills(asset.tenancies)}</td>
            <td>${deviceCount}</td>
            <td><span class="pill ${pillClass}" title="${escapeHtml(issue || status)}">${escapeHtml(status)}</span></td>
            <td class="filter-action-cell"></td>
          </tr>`;
      }).join("");
      applyActionButtonAccess(body);
      const selectAll = document.getElementById("asset-select-all");
      if (selectAll) {
        selectAll.checked = visibleAssets.length > 0 && visibleAssets.every((asset) => selectedBulkAssetIds.has(asset.id));
        selectAll.indeterminate = visibleAssets.some((asset) => selectedBulkAssetIds.has(asset.id)) && !selectAll.checked;
      }
      renderBulkActions();
    }

    function openAssetDevices(assetId) {
      const asset = findAsset(assetId);
      if (!asset) return;
      const network = findNetwork(asset.networkId);
      const devices = sortedByLabel(appState.devices.filter((device) => device.assetId === asset.id));
      const issue = assetIpIssue(asset);
      activeModalKind = "asset-devices";
      activeEditId = asset.id;
      modalTitle.textContent = `${asset.name} devices`;
      modalShell.classList.add("workspace-modal");
      modalBody.innerHTML = `
        <div class="detail-grid">
          ${detailItem("Site", asset.site)}
          ${detailItem("Network", network ? networkLabel(network) : "No network assigned", issue.includes("One or more devices") ? issue : "")}
          ${detailItem("Asset Type", assetInventoryTypeDisplay(asset))}
          ${detailItem("Devices", devices.length, issue.includes("Missing configured device") || issue.includes("No devices assigned") ? issue : "")}
        </div>
        <div class="table-wrap modal-table-wrap">
          <table class="mini-table">
            <thead><tr><th>Device</th><th>Role</th><th>IP</th><th>Tenant</th><th>Target Firmware</th><th>Actions</th></tr></thead>
            <tbody>
              ${devices.length ? devices.map((device) => `
                <tr>
                  <td>${escapeHtml(device.name)}</td>
                  <td>${escapeHtml(device.function || device.equipment)}</td>
                  <td class="mono">${escapeHtml(device.ip || "-")}</td>
                  <td>${escapeHtml(device.tenant)}</td>
                  <td><span class="pill ${firmwarePillClass(targetFirmwareForDevice(device))}">${escapeHtml(targetFirmwareForDevice(device))}</span></td>
                  <td>
                    <div class="row-actions">
                      <button class="btn" type="button" data-asset-device-edit="${escapeHtml(device.id)}" ${canUse("technologyTechnician") ? "" : "disabled"}>EDIT</button>
                      <button class="btn danger" type="button" data-asset-device-delete="${escapeHtml(device.id)}" ${canUse("technologyTechnician") ? "" : "disabled"}>DELETE</button>
                    </div>
                  </td>
                </tr>`).join("") : `<tr><td colspan="6">No devices added for this asset yet.</td></tr>`}
            </tbody>
          </table>
        </div>
        ${modalDeleteAction("asset", "DELETE ASSET", "technologyTechnician")}`;
      modalConfirm.hidden = true;
      modalCancel.textContent = "Close";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
    }

    function renderDevices() {
      const body = document.getElementById("device-table-body");
      const nameFilter = document.getElementById("device-name").value.toLowerCase();
      const ipFilter = document.getElementById("device-ip")?.value.trim().toLowerCase() || "";
      const modelFilter = (document.getElementById("device-model")?.value || document.getElementById("device-model-search")?.value || "").toLowerCase();
      const assetFilter = (document.getElementById("device-asset")?.value || document.getElementById("device-asset-search")?.value || "").toLowerCase();
      const imsiFilter = normaliseImsi(document.getElementById("device-imsi")?.value || document.getElementById("device-imsi-search")?.value || "");
      const tenantFilters = selectedDeviceTenantFilters();
      const equipmentFilter = document.getElementById("device-type").value;
      const statusFilter = document.getElementById("device-status")?.value || "";
      const rows = sortedByLabel(appState.devices.filter((device) => {
        const assetName = deviceAssetName(device);
        const template = deviceTemplateForDevice(device);
        const displayType = deviceTypeDisplay(device);
        const displayStatus = deviceDisplayStatus(device).status;
        const matchesGlobalSite = siteIsAllowed(device.site);
        const matchesName = !nameFilter || device.name.toLowerCase().includes(nameFilter);
        const matchesIp = !ipFilter || String(device.ip || "").toLowerCase().includes(ipFilter);
        const matchesModel = !modelFilter || deviceModelValue(device).toLowerCase().includes(modelFilter);
        const matchesAsset = !assetFilter || assetName.toLowerCase().includes(assetFilter);
        const matchesImsi = !imsiFilter || normaliseImsi(device.imsi || "").toLowerCase().includes(imsiFilter);
        const matchesTenant = !tenantFilters.length || tenantFilters.includes(device.tenant);
        const matchesEquipment = !equipmentFilter || template?.name === equipmentFilter || displayType === equipmentFilter || device.equipment === equipmentFilter;
        const matchesStatus = !statusFilter || displayStatus === statusFilter;
        return matchesGlobalSite && matchesName && matchesIp && matchesModel && matchesAsset && matchesImsi && matchesTenant && matchesEquipment && matchesStatus;
      }));
      selectedBulkDeviceIds = new Set([...selectedBulkDeviceIds].filter((id) => rows.some((device) => device.id === id)));
      if (!rows.some((device) => device.id === lastBulkDeviceId)) lastBulkDeviceId = "";
      body.innerHTML = rows.map((device) => {
        const { issue, status, pillClass, rowClass } = deviceDisplayStatus(device);
        return `
        <tr class="clickable-row ${rowClass}" tabindex="0" data-device-id="${escapeHtml(device.id)}">
          <td class="select-col"><input type="checkbox" data-bulk-device-id="${escapeHtml(device.id)}" ${selectedBulkDeviceIds.has(device.id) ? "checked" : ""}></td>
          <td>${escapeHtml(device.name)}</td>
          <td class="mono">${escapeHtml(device.ip || "-")}</td>
          <td>${escapeHtml(deviceTypeDisplay(device))}</td>
          <td>${escapeHtml(deviceModelValue(device) || "-")}</td>
          <td>${escapeHtml(deviceAssetName(device))}</td>
          <td>${escapeHtml(device.tenant)}</td>
          <td class="mono">${escapeHtml(normaliseImsi(device.imsi || "") || "-")}</td>
          <td><span class="pill ${pillClass}" title="${escapeHtml(issue || status)}">${escapeHtml(status)}</span></td>
          <td class="filter-action-cell"></td>
        </tr>`;
      }).join("");
      applyActionButtonAccess(body);
      const selectAll = document.getElementById("device-select-all");
      if (selectAll) {
        selectAll.checked = rows.length > 0 && rows.every((device) => selectedBulkDeviceIds.has(device.id));
        selectAll.indeterminate = rows.some((device) => selectedBulkDeviceIds.has(device.id)) && !selectAll.checked;
      }
      renderBulkActions();
    }

    function defaultChangeRows() {
      return [
        { site: "Northstar Mine", when: "2026-05-26 09:02:00", page: "IPAM", description: "Allocated 10.50.20.0 in /23 pool", user: "Designer Demo" },
        { site: "All Sites", when: "2026-05-25 15:44:00", page: "Manage", description: "Created EnergyOPS tenant", user: "Network Ops" },
        { site: "All Sites", when: "2026-03-26 11:08:00", page: "Manage", description: "CSV validation failed on VLAN column", user: "System" }
      ];
    }

    function displayDateTime(value) {
      if (!value) return "";
      if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return value;
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? value : formatDateTime(parsed);
    }

    function rowDateFromDisplay(value) {
      const normalised = String(value || "").replace(" ", "T");
      const parsed = new Date(normalised);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    function parseChangeDateTime(value) {
      const text = String(value || "").trim();
      if (!text) return null;
      const candidate = text.includes("T") ? text : text.replace(" ", "T");
      const parsed = new Date(candidate);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    function dateTimeLocalToDisplay(value) {
      if (!value) return "";
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? value.replace("T", " ") : formatDateTime(parsed);
    }

    function changeDateTimeFilter(rowWhen) {
      const rowDate = rowDateFromDisplay(rowWhen);
      const startInput = document.getElementById("change-range-start")?.value || "";
      const endInput = document.getElementById("change-range-end")?.value || "";
      const typed = (document.getElementById("change-filter-datetime")?.value || "").trim();

      if (startInput || endInput) {
        const start = parseChangeDateTime(startInput);
        const end = parseChangeDateTime(endInput);
        if (!rowDate) return false;
        if (start && rowDate < start) return false;
        if (end && rowDate > end) return false;
        return true;
      }

      if (!typed) return true;
      const rangeParts = typed.split(/\s+(?:to|-)\s+/i).map((part) => part.trim()).filter(Boolean);
      if (rangeParts.length === 2) {
        const start = parseChangeDateTime(rangeParts[0]);
        const end = parseChangeDateTime(rangeParts[1]);
        if (!rowDate || (!start && !end)) return rowWhen.toLowerCase().includes(typed.toLowerCase());
        if (start && rowDate < start) return false;
        if (end && rowDate > end) return false;
        return true;
      }

      return rowWhen.toLowerCase().includes(typed.toLowerCase());
    }

    function changeLogRows() {
      return (appState.changeLog.length ? appState.changeLog : defaultChangeRows()).map((row) => ({
        site: row.site || "All Sites",
        when: displayDateTime(row.when),
        page: pageName(row.page || row.area),
        description: row.description || row.change || "",
        user: row.user || row.by || "Prototype user"
      }));
    }

    function visibleChangeLogRows() {
      const pageFilter = document.getElementById("change-filter-page")?.value || "";
      const descriptionFilter = (document.getElementById("change-filter-description")?.value || "").toLowerCase();
      const userFilter = (document.getElementById("change-filter-user")?.value || "").toLowerCase();
      return changeLogRows().filter((row) => {
        const matchesSite = roleHasAllSites() && !effectiveSiteFilter() ? true : siteIsAllowed(row.site);
        const matchesDateTime = changeDateTimeFilter(row.when);
        const matchesPage = !pageFilter || row.page === pageFilter;
        const matchesDescription = !descriptionFilter || row.description.toLowerCase().includes(descriptionFilter);
        const matchesUser = !userFilter || row.user.toLowerCase().includes(userFilter);
        return matchesSite && matchesDateTime && matchesPage && matchesDescription && matchesUser;
      });
    }

    function siteScopedChangeLogRows() {
      return changeLogRows().filter((row) => {
        if (roleHasAllSites() && !effectiveSiteFilter()) return true;
        return siteIsAllowed(row.site);
      });
    }

    function changeCountSince(hours) {
      const since = Date.now() - (hours * 60 * 60 * 1000);
      return siteScopedChangeLogRows().filter((row) => {
        const rowDate = rowDateFromDisplay(row.when);
        return rowDate && rowDate.getTime() >= since;
      }).length;
    }

    function visibleSiteNetworks() {
      return filterByAllowedSite(appState.networks);
    }

    function visibleSiteAssets() {
      return filterByAllowedSite(appState.assets);
    }

    function visibleSiteDevices() {
      return filterByAllowedSite(appState.devices);
    }

    function homeRepositorySummary() {
      const summary = appState.repositorySummary;
      if (!summary) return null;
      const selectedSite = effectiveSiteFilter();
      if (selectedSite && summary.bySite?.[selectedSite]) return summary.bySite[selectedSite];
      if (!selectedSite || roleHasAllSites()) return summary.totals || null;
      const scopedSite = defaultScopedSite();
      return scopedSite ? summary.bySite?.[scopedSite] || null : null;
    }

    function canUseHomeRepositorySummary() {
      return Boolean(appState.repositorySummary) && !repositoryFullHydrated && loadedRepositorySites.size === 0;
    }

    function renderHome() {
      const networks = visibleSiteNetworks();
      const assets = visibleSiteAssets();
      const devices = visibleSiteDevices();
      const violations = ipViolations().filter((row) => siteIsAllowed(row.site));
      const highUtilisationNetworks = networks.filter((network) => networkUtilisation(network) > 80);
      const summary = canUseHomeRepositorySummary() ? homeRepositorySummary() : null;

      document.getElementById("home-ipam-violations-value").textContent = violations.length;
      document.getElementById("home-changes-24h-value").textContent = summary?.changes24h ?? changeCountSince(24);
      document.getElementById("home-changes-7d-value").textContent = summary?.changes7d ?? changeCountSince(24 * 7);
      document.getElementById("home-high-utilisation-value").textContent = summary?.highUtilisationNetworks ?? highUtilisationNetworks.length;
      document.getElementById("home-assets-value").textContent = summary?.assets ?? assets.length;
      document.getElementById("home-devices-value").textContent = summary?.devices ?? devices.length;

      const changeRows = visibleChangeLogRows().slice(0, 5);
      const violationRows = violations.slice(0, 10);
      const violationsPanel = document.getElementById("home-violations-panel");
      if (violationsPanel) {
        violationsPanel.hidden = !violationRows.length;
      }
      document.getElementById("home-change-log-body").innerHTML = changeRows.length ? changeRows.map((row) => `
        <tr>
          <td>${escapeHtml(row.site)}</td>
          <td>${escapeHtml(row.when)}</td>
          <td>${escapeHtml(row.page)}</td>
          <td>${escapeHtml(row.description)}</td>
          <td>${escapeHtml(row.user)}</td>
        </tr>`).join("") : `<tr><td colspan="5">No changes recorded for this site.</td></tr>`;

      document.getElementById("home-ip-violations-body").innerHTML = violationRows.map((row) => `
        <tr class="violation-row clickable-row" tabindex="0" data-violation-type="${escapeHtml(row.type)}" data-violation-id="${escapeHtml(row.id)}">
          <td>${escapeHtml(row.site)}</td>
          <td>${escapeHtml(row.type)}</td>
          <td>${escapeHtml(row.name)}</td>
          <td>${escapeHtml(row.issue)} ${violationInfo(row.issue)}</td>
        </tr>`).join("");

      const utilisedNetworks = [...networks]
        .sort((first, second) => networkUtilisation(second) - networkUtilisation(first))
        .slice(0, 5);
      document.getElementById("home-utilised-networks-body").innerHTML = utilisedNetworks.length ? utilisedNetworks.map((network) => `
        <tr>
          <td>${escapeHtml(network.vlan)}</td>
          <td>${escapeHtml(network.vlanName)}</td>
          <td class="mono">${escapeHtml(network.network)}${escapeHtml(network.subnet)}</td>
          <td>${utilisationCell(networkUtilisation(network))}</td>
        </tr>`).join("") : `<tr><td colspan="4">No networks added for this site.</td></tr>`;
    }

    function renderChangeLog() {
      const rows = visibleChangeLogRows();
      document.getElementById("change-log-body").innerHTML = rows.length ? rows.map((row) => `
        <tr>
          <td>${escapeHtml(row.site || "All Sites")}</td>
          <td>${escapeHtml(row.when)}</td>
          <td>${escapeHtml(row.page)}</td>
          <td>${escapeHtml(row.description)}</td>
          <td>${escapeHtml(row.user)}</td>
          <td class="filter-action-cell"></td>
        </tr>`).join("") : `<tr><td colspan="6">No changes match the selected filters.</td></tr>`;
    }

    function allocationTableRowsHtml(entries, { canBulkAllocate = false, allowSelection = true, emptyMessage = "No allocation records match the current filter." } = {}) {
      if (!entries.length) {
        return allocationRowHtml("", { device: emptyMessage }, { emptyColspan: canBulkAllocate ? 5 : 4 });
      }
      return entries.map(({ ip, record }) => allocationRowHtml(ip, record, { canBulkAllocate, allowSelection })).join("");
    }

    function filteredAllocationCellHtml(ip, record) {
      const label = record.label || statusLabel(record.status);
      const title = record.status === "available"
        ? `${ip} available`
        : `${ip} ${label} - ${record.asset} / ${record.device}`;
      const disabled = record.status === "unavailable" ? " disabled" : "";
      return `<button class="ip-cell ${escapeHtml(record.status)}" type="button" title="${escapeHtml(title)}" data-ip="${escapeHtml(ip)}"${disabled}>.${escapeHtml(ip.split(".").pop())}</button>`;
    }

    function renderFilteredAllocationExtraTables(row, filter = activeIpamAllocationFilter()) {
      if (!allocationExtraTables) return;
      if (!row || !hasIpamAllocationFilter(filter)) {
        allocationExtraTables.innerHTML = "";
        return;
      }
      const values = currentIpamFilterValues();
      const sections = [...document.querySelectorAll("#ipam-table tbody tr")]
        .filter((item) => item !== row && rowMatchesIpamFilters(item, values))
        .map((item) => ({
          row: item,
          entries: filteredAllocationEntriesForRow(item, filter)
        }))
        .filter((section) => section.entries.length);
      allocationExtraTables.innerHTML = sections.map((section) => `
        <section class="allocation-subnet-section">
          <h3>${escapeHtml(selectedSubnetLabel(section.row))}</h3>
          <div class="allocation-table-scroll">
            <table class="mini-table">
              <thead>
                <tr>
                  <th>IP</th>
                  <th>Status</th>
                  <th>Asset</th>
                  <th>Device</th>
                </tr>
              </thead>
              <tbody>
                ${allocationTableRowsHtml(section.entries, { allowSelection: false })}
              </tbody>
            </table>
          </div>
        </section>`).join("");
    }

    function renderAllocation(row = selectedNetworkRow()) {
      if (!row) {
        allocationGrid.innerHTML = "";
        allocationList.innerHTML = "";
        if (allocationExtraTables) allocationExtraTables.innerHTML = "";
        allocationGrid.classList.remove("filtered");
        allocationRange.textContent = "";
        allocationPageLabel.textContent = "";
        allocationPrevPage.disabled = true;
        allocationNextPage.disabled = true;
        renderAllocationBulkActions(null);
        return;
      }

      const canBulkAllocate = canUse("technologySpecialist");
      const filter = activeIpamAllocationFilter();
      const isFilteredAllocation = hasIpamAllocationFilter(filter);
      document.getElementById("allocation-title").textContent = `Selected subnet: ${selectedSubnetLabel(row)}`;
      const pageCount = pageCountFor(row);
      allocationPageIndex = Math.max(0, Math.min(allocationPageIndex, pageCount - 1));
      const totalAddresses = prefixTotal(row);
      const pageSize = prefixLength(row) > 24 ? totalAddresses : 256;
      const firstAddressNumber = ipToNumber(row.dataset.network) + (allocationPageIndex * pageSize);
      const lastAddressNumber = Math.min(ipToNumber(row.dataset.network) + totalAddresses - 1, firstAddressNumber + pageSize - 1);

      allocationGrid.classList.toggle("filtered", isFilteredAllocation);

      if (isFilteredAllocation) {
        const filteredEntries = filteredAllocationEntriesForRow(row, filter);
        allocationRange.textContent = `${row.dataset.network} - ${broadcastAddress(row)}`;
        allocationPageLabel.textContent = filter.ipAddress ? `${filteredEntries.length} IP match${filteredEntries.length === 1 ? "" : "es"}` : `${filteredEntries.length} assigned`;
        allocationPrevPage.disabled = true;
        allocationNextPage.disabled = true;
        allocationGrid.innerHTML = filteredEntries.length
          ? filteredEntries.map(({ ip, record }) => filteredAllocationCellHtml(ip, record)).join("")
          : `<div class="ip-grid-empty">${filter.ipAddress ? "No IP matches the current Network / IP filter." : "No assigned IPs match the current asset or device filter."}</div>`;
        allocationList.innerHTML = allocationTableRowsHtml(filteredEntries, {
          canBulkAllocate,
          emptyMessage: filter.ipAddress ? "No IP matches the current Network / IP filter for this subnet." : "No assigned IPs match the current asset or device filter for this subnet."
        });
        renderFilteredAllocationExtraTables(row, filter);
        renderAllocationBulkActions(row);
        return;
      }

      allocationRange.textContent = `${numberToIp(firstAddressNumber)} - ${numberToIp(lastAddressNumber)}`;
      allocationPageLabel.textContent = `Page ${allocationPageIndex + 1} of ${pageCount}`;
      allocationPrevPage.disabled = allocationPageIndex === 0;
      allocationNextPage.disabled = allocationPageIndex >= pageCount - 1;
      if (allocationExtraTables) allocationExtraTables.innerHTML = "";

      const cells = [];
      const rows = [];
      for (let index = 0; index < pageSize; index += 1) {
        const ip = numberToIp(firstAddressNumber + index);
        const record = addressRecord(ip, row);
        const label = record.label || statusLabel(record.status);
        const octet = ip.split(".").pop();
        const title = record.status === "available"
          ? `${ip} available`
          : `${ip} ${label} - ${record.asset} / ${record.device}`;
        const disabled = record.status === "unavailable" ? " disabled" : "";

        cells.push(`<button class="ip-cell ${record.status}" type="button" title="${escapeHtml(title)}" data-ip="${escapeHtml(ip)}"${disabled}>.${escapeHtml(octet)}</button>`);
        rows.push(allocationRowHtml(ip, record, { canBulkAllocate }));
      }

      allocationGrid.innerHTML = cells.join("");
      allocationList.innerHTML = rows.join("");
      renderAllocationBulkActions(row);
    }

    function datalistOptions(records, valueKey, labelKey = valueKey) {
      return records.map((record) => {
        const value = record[valueKey];
        const label = record[labelKey] || value;
        return `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;
      }).join("");
    }

    function eventClosest(event, selector) {
      const target = event?.target;
      const element = target instanceof Element ? target : target?.parentElement;
      return element?.closest?.(selector) || null;
    }

    const DROPDOWN_VISIBLE_OPTION_LIMIT = 8;
    const DROPDOWN_LIMIT_MESSAGE = "Showing first 8 results. Type to refine.";
    const DROPDOWN_FLOATING_Z_INDEX = 10070;
    const dropdownPanelState = new WeakMap();

    function dropdownPanelForOwner(owner, selector) {
      if (!owner) return null;
      return owner.querySelector(selector) || owner.__floatingDropdownPanel || null;
    }

    function ownerForDropdownOption(option, ownerSelector, panelSelector) {
      const owner = option?.closest?.(ownerSelector);
      if (owner) return owner;
      const panel = option?.closest?.(panelSelector);
      return dropdownPanelState.get(panel)?.owner || null;
    }

    function shouldFloatDropdownPanel(owner) {
      return Boolean(owner?.closest?.(".modal, .table-wrap"));
    }

    function positionFloatingDropdownPanel(owner) {
      const panel = owner?.__floatingDropdownPanel;
      if (!owner || !panel || panel.hidden) return;
      const anchor = owner.querySelector("[data-searchable-select-input], [data-filter-combo-input], .multi-filter-toggle") || owner;
      const anchorRect = anchor.getBoundingClientRect();
      const ownerRect = owner.getBoundingClientRect();
      const viewportPadding = 8;
      const width = Math.min(Math.max(anchorRect.width, ownerRect.width), window.innerWidth - (viewportPadding * 2));
      const left = Math.min(Math.max(anchorRect.left, viewportPadding), Math.max(viewportPadding, window.innerWidth - width - viewportPadding));
      const belowTop = anchorRect.bottom + 4;
      const belowSpace = window.innerHeight - belowTop - viewportPadding;
      const aboveSpace = anchorRect.top - viewportPadding - 4;
      const placeAbove = belowSpace < 160 && aboveSpace > belowSpace;
      const maxHeight = Math.max(120, Math.min(320, placeAbove ? aboveSpace : belowSpace));
      const top = placeAbove ? Math.max(viewportPadding, anchorRect.top - maxHeight - 4) : belowTop;
      Object.assign(panel.style, {
        position: "fixed",
        top: `${top}px`,
        right: "auto",
        left: `${left}px`,
        width: `${width}px`,
        maxHeight: `${maxHeight}px`,
        overflowY: "auto",
        zIndex: String(DROPDOWN_FLOATING_Z_INDEX)
      });
    }

    function floatDropdownPanel(owner, panel) {
      if (!owner || !panel || !shouldFloatDropdownPanel(owner)) return;
      if (!dropdownPanelState.has(panel)) {
        const placeholder = document.createComment("dropdown panel placeholder");
        panel.parentNode?.insertBefore(placeholder, panel);
        dropdownPanelState.set(panel, { owner, placeholder });
        panel.classList.add("combo-options-floating");
        document.body.append(panel);
      }
      owner.__floatingDropdownPanel = panel;
      positionFloatingDropdownPanel(owner);
    }

    function restoreDropdownPanel(panel) {
      const state = dropdownPanelState.get(panel);
      if (!state) return;
      panel.classList.remove("combo-options-floating");
      panel.removeAttribute("style");
      if (state.placeholder.parentNode) {
        state.placeholder.parentNode.insertBefore(panel, state.placeholder);
        state.placeholder.remove();
      } else {
        panel.remove();
      }
      if (state.owner?.__floatingDropdownPanel === panel) delete state.owner.__floatingDropdownPanel;
      dropdownPanelState.delete(panel);
    }

    function closeDetachedFloatingDropdownPanels(except = null) {
      document.querySelectorAll(".combo-options-floating").forEach((panel) => {
        const owner = dropdownPanelState.get(panel)?.owner;
        if (owner === except || (owner && document.body.contains(owner))) return;
        panel.hidden = true;
        restoreDropdownPanel(panel);
      });
    }

    function forceCloseDropdownPanels(panelSelector) {
      document.querySelectorAll(panelSelector).forEach((panel) => {
        const owner = dropdownPanelState.get(panel)?.owner || panel.closest("[data-searchable-select], [data-filter-combo]");
        const input = owner?.querySelector("[data-searchable-select-input], [data-filter-combo-input]");
        if (input) input.setAttribute("aria-expanded", "false");
        panel.hidden = true;
        restoreDropdownPanel(panel);
      });
    }

    function deferForceCloseDropdownPanels(panelSelector) {
      window.setTimeout(() => forceCloseDropdownPanels(panelSelector), 0);
      window.setTimeout(() => forceCloseDropdownPanels(panelSelector), 150);
    }

    function setDropdownPanelOpen(owner, panel, open) {
      if (!panel) return;
      panel.hidden = !open;
      if (open) {
        floatDropdownPanel(owner, panel);
      } else {
        restoreDropdownPanel(panel);
      }
    }

    function repositionFloatingDropdownPanels() {
      document.querySelectorAll(".combo-options-floating").forEach((panel) => {
        const owner = dropdownPanelState.get(panel)?.owner;
        if (owner) positionFloatingDropdownPanel(owner);
      });
    }

    function filterComboOptionsHtml(options, emptyText = "No matching records") {
      const optionItems = options.map((option) => {
        const value = typeof option === "string" ? option : option.value;
        const optionLabel = typeof option === "string" ? option : option.label || option.value;
        const matchText = typeof option === "string" ? option : option.matchText || `${optionLabel} ${value}`;
        return `<button class="combo-option" type="button" role="option" data-filter-combo-option data-filter-combo-value="${escapeHtml(value)}" data-filter-combo-label="${escapeHtml(optionLabel)}" data-filter-combo-match="${escapeHtml(matchText)}">${escapeHtml(optionLabel)}</button>`;
      }).join("");
      return `${optionItems}<div class="combo-option-empty" data-filter-combo-empty hidden>${escapeHtml(emptyText)}</div><div class="combo-option-limit" data-filter-combo-limit hidden>${escapeHtml(DROPDOWN_LIMIT_MESSAGE)}</div>`;
    }

    function filterableComboHtml({ label, field, id, placeholder, options, value = "", freeText = true, emptyText = "No matching records", fieldClass = "", labelSuffix = "", inputAttributes = "", valueInputAttributes = "" }) {
      return `
        <div class="field combo-field${fieldClass}">
          <label for="${escapeHtml(id)}">${escapeHtml(label)}${labelSuffix}</label>
          <div class="filter-combo" data-filter-combo>
            <input data-field="${escapeHtml(field)}" data-filter-combo-value type="hidden" value="${escapeHtml(value)}"${valueInputAttributes ? ` ${valueInputAttributes}` : ""}>
            <input id="${escapeHtml(id)}" data-filter-combo-input data-filter-combo-free-text="${freeText ? "true" : "false"}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${escapeHtml(id)}-options" placeholder="${escapeHtml(placeholder)}"${inputAttributes ? ` ${inputAttributes}` : ""}>
            <button class="combo-toggle" type="button" data-filter-combo-toggle aria-label="Show ${escapeHtml(label.toLowerCase())} options"></button>
            <div class="combo-options" id="${escapeHtml(id)}-options" role="listbox" data-filter-combo-options hidden>
              ${filterComboOptionsHtml(options, emptyText)}
            </div>
          </div>
        </div>`;
    }

    function closeFilterCombo(combo) {
      const input = combo?.querySelector("[data-filter-combo-input]");
      const options = dropdownPanelForOwner(combo, "[data-filter-combo-options]");
      syncFilterComboDisplay(combo, { preserveTyped: input?.dataset.filterComboFreeText !== "false" });
      if (input) input.setAttribute("aria-expanded", "false");
      if (options) setDropdownPanelOpen(combo, options, false);
      options?.querySelectorAll("[data-filter-combo-option].active").forEach((option) => option.classList.remove("active"));
    }

    function closeFilterCombos(except = null) {
      document.querySelectorAll("[data-filter-combo]").forEach((combo) => {
        if (combo !== except) closeFilterCombo(combo);
      });
      closeDetachedFloatingDropdownPanels(except);
    }

    function visibleFilterComboOptions(combo) {
      const optionsPanel = dropdownPanelForOwner(combo, "[data-filter-combo-options]");
      return [...(optionsPanel?.querySelectorAll("[data-filter-combo-option]") || [])].filter((option) => !option.hidden);
    }

    function filterComboBasePlaceholder(input) {
      if (!input) return "Search";
      if (!input.dataset.filterComboBasePlaceholder) {
        input.dataset.filterComboBasePlaceholder = input.getAttribute("placeholder") || "Search";
      }
      return input.dataset.filterComboBasePlaceholder;
    }

    function filterComboOptionForValue(combo, value = "") {
      const optionsPanel = dropdownPanelForOwner(combo, "[data-filter-combo-options]");
      const normalised = String(value || "").trim().toLowerCase();
      if (!normalised) return null;
      return [...(optionsPanel?.querySelectorAll("[data-filter-combo-option]") || [])].find((option) => {
        const optionValue = String(option.dataset.filterComboValue || "").trim().toLowerCase();
        const optionLabel = String(option.dataset.filterComboLabel || option.textContent || "").trim().toLowerCase();
        return optionValue === normalised || optionLabel === normalised;
      }) || null;
    }

    function syncFilterComboDisplay(combo, { preserveTyped = false } = {}) {
      const input = combo?.querySelector("[data-filter-combo-input]");
      const valueInput = combo?.querySelector("[data-filter-combo-value]");
      if (!input) return;
      const basePlaceholder = filterComboBasePlaceholder(input);
      const selectedOption = filterComboOptionForValue(combo, valueInput?.value || "");
      const selectedLabel = selectedOption?.dataset.filterComboLabel || selectedOption?.textContent?.trim() || valueInput?.value || "";
      const displayLabel = selectedLabel || basePlaceholder;
      const currentValue = input.value.trim();
      input.dataset.filterComboDisplayLabel = selectedLabel;
      input.placeholder = displayLabel;
      if (!preserveTyped || !currentValue || currentValue === selectedLabel || currentValue === basePlaceholder) {
        input.value = "";
      }
    }

    function syncFilterComboValue(combo) {
      const input = combo?.querySelector("[data-filter-combo-input]");
      const valueInput = combo?.querySelector("[data-filter-combo-value]");
      if (!input || !valueInput) return;
      const inputValue = input.value.trim();
      if (input.dataset.filterComboFreeText !== "false") {
        valueInput.value = inputValue;
        return;
      }
      if (!inputValue) valueInput.value = "";
    }

    function updateFilterCombo(combo, open = true, syncValue = true) {
      const input = combo?.querySelector("[data-filter-combo-input]");
      const optionsPanel = dropdownPanelForOwner(combo, "[data-filter-combo-options]");
      if (!input || !optionsPanel) return;
      bindFilterComboOptionButtons(combo);
      const query = input.value.trim().toLowerCase();
      let matchCount = 0;
      let visibleCount = 0;
      optionsPanel.querySelectorAll("[data-filter-combo-option]").forEach((option) => {
        const haystack = `${option.dataset.filterComboMatch || ""} ${option.dataset.filterComboValue || ""} ${option.textContent || ""}`.toLowerCase();
        const matches = !query || haystack.includes(query);
        if (matches) matchCount += 1;
        const visible = matches && visibleCount < DROPDOWN_VISIBLE_OPTION_LIMIT;
        option.hidden = !visible;
        option.classList.remove("active");
        if (visible) visibleCount += 1;
      });
      if (syncValue) syncFilterComboValue(combo);
      const emptyState = optionsPanel.querySelector("[data-filter-combo-empty]");
      if (emptyState) emptyState.hidden = matchCount > 0;
      const limitState = optionsPanel.querySelector("[data-filter-combo-limit]");
      if (limitState) limitState.hidden = matchCount <= DROPDOWN_VISIBLE_OPTION_LIMIT;
      const firstVisible = optionsPanel.querySelector("[data-filter-combo-option]:not([hidden]):not(:disabled)");
      if (firstVisible) firstVisible.classList.add("active");
      setDropdownPanelOpen(combo, optionsPanel, open);
      input.setAttribute("aria-expanded", open ? "true" : "false");
    }

    function selectFilterComboOption(option, { refocus = false } = {}) {
      const combo = ownerForDropdownOption(option, "[data-filter-combo]", "[data-filter-combo-options]");
      const input = combo?.querySelector("[data-filter-combo-input]");
      const valueInput = combo?.querySelector("[data-filter-combo-value]");
      if (!input) return;
      const label = option.dataset.filterComboLabel || option.textContent.trim();
      input.value = "";
      input.placeholder = label || filterComboBasePlaceholder(input);
      input.dataset.filterComboDisplayLabel = label;
      if (valueInput) valueInput.value = option.dataset.filterComboValue || label;
      closeFilterCombo(combo);
      if (refocus) input.focus();
      else input.blur();
      valueInput?.dispatchEvent(new Event("change", { bubbles: true }));
      if (!refocus) deferForceCloseDropdownPanels("[data-filter-combo-options]");
    }

    function handleFilterComboOptionEvent(event, { refocus = false } = {}) {
      const option = eventClosest(event, "[data-filter-combo-option]");
      if (!option) return false;
      event.preventDefault();
      event.stopPropagation();
      selectFilterComboOption(option, { refocus });
      return true;
    }

    function bindFilterComboOptionButtons(combo) {
      return combo;
    }

    function moveFilterComboSelection(input, direction) {
      const combo = input.closest("[data-filter-combo]");
      updateFilterCombo(combo, true, false);
      const options = visibleFilterComboOptions(combo);
      if (!options.length) return;
      const current = options.findIndex((option) => option.classList.contains("active"));
      const next = current < 0 ? (direction > 0 ? 0 : options.length - 1) : (current + direction + options.length) % options.length;
      options.forEach((option) => option.classList.remove("active"));
      options[next].classList.add("active");
      options[next].scrollIntoView({ block: "nearest" });
    }

    function selectedOptionLabel(select) {
      const option = select?.selectedOptions?.[0] || select?.options?.[select.selectedIndex];
      return option ? option.textContent.trim() : "";
    }

    function searchableSelectPlaceholder(select) {
      return selectedOptionLabel(select) || select?.options?.[0]?.textContent?.trim() || "Select";
    }

    function searchableSelectOptionHtml(select, query = "") {
      const filter = String(query || "").trim().toLowerCase();
      const options = [...(select?.options || [])];
      let matchCount = 0;
      let visibleCount = 0;
      const items = options.map((option, index) => {
        const label = option.textContent.trim() || option.value;
        const haystack = `${label} ${option.value}`.toLowerCase();
        const matches = !filter || haystack.includes(filter);
        if (matches) matchCount += 1;
        const hidden = !matches || visibleCount >= DROPDOWN_VISIBLE_OPTION_LIMIT;
        if (!hidden) visibleCount += 1;
        const selected = option.selected && !hidden ? " active" : "";
        return `<button class="combo-option${selected}" type="button" role="option" data-searchable-select-option data-searchable-select-index="${index}" data-searchable-select-value="${escapeHtml(option.value)}" data-searchable-select-label="${escapeHtml(label)}"${hidden ? " hidden" : ""}${option.disabled ? " disabled" : ""}>${escapeHtml(label)}</button>`;
      }).join("");
      return `${items}<div class="combo-option-empty" data-searchable-select-empty${matchCount ? " hidden" : ""}>No matching options</div><div class="combo-option-limit" data-searchable-select-limit${matchCount > DROPDOWN_VISIBLE_OPTION_LIMIT ? "" : " hidden"}>${escapeHtml(DROPDOWN_LIMIT_MESSAGE)}</div>`;
    }

    function setSearchableSelectOptions(options, html) {
      if (options && options.innerHTML !== html) options.innerHTML = html;
      bindSearchableSelectOptionButtons(options);
    }

    function searchableSelectWrapper(select) {
      return select?.closest("[data-searchable-select]");
    }

    function searchableSelectNative(wrapper) {
      return wrapper?.querySelector("select[data-searchable-select-native], select.searchable-select-native") || null;
    }

    function syncSearchableSelectDisplay(select) {
      const wrapper = searchableSelectWrapper(select);
      if (!wrapper) return;
      const input = wrapper.querySelector("[data-searchable-select-input]");
      const toggle = wrapper.querySelector("[data-searchable-select-toggle]");
      const options = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
      if (!input || !options) return;
      input.value = "";
      input.placeholder = searchableSelectPlaceholder(select);
      input.dataset.searchableSelectDisplayLabel = selectedOptionLabel(select);
      input.dataset.searchableSelectLastValue = input.value;
      input.disabled = select.disabled;
      if (toggle) toggle.disabled = select.disabled;
      setSearchableSelectOptions(options, searchableSelectOptionHtml(select));
    }

    function updateSearchableSelect(select, open = true) {
      const wrapper = searchableSelectWrapper(select);
      if (!wrapper) return;
      const input = wrapper.querySelector("[data-searchable-select-input]");
      const options = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
      if (!input || !options) return;
      setSearchableSelectOptions(options, searchableSelectOptionHtml(select, input.value));
      if (!options.querySelector("[data-searchable-select-option].active:not([hidden]):not(:disabled)")) {
        options.querySelector("[data-searchable-select-option]:not([hidden]):not(:disabled)")?.classList.add("active");
      }
      input.dataset.searchableSelectLastValue = input.value;
      const shouldOpen = open && !select.disabled;
      setDropdownPanelOpen(wrapper, options, shouldOpen);
      input.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
    }

    function closeSearchableSelect(wrapper) {
      const select = searchableSelectNative(wrapper);
      const input = wrapper?.querySelector("[data-searchable-select-input]");
      const options = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
      if (options) setDropdownPanelOpen(wrapper, options, false);
      if (input) input.setAttribute("aria-expanded", "false");
      if (select) syncSearchableSelectDisplay(select);
    }

    function closeSearchableSelects(except = null) {
      document.querySelectorAll("[data-searchable-select]").forEach((wrapper) => {
        if (wrapper !== except) closeSearchableSelect(wrapper);
      });
      closeDetachedFloatingDropdownPanels(except);
    }

    function selectSearchableSelectOption(optionButton, { refocus = false } = {}) {
      const wrapper = ownerForDropdownOption(optionButton, "[data-searchable-select]", "[data-searchable-select-options]");
      const select = searchableSelectNative(wrapper);
      const input = wrapper?.querySelector("[data-searchable-select-input]");
      const optionIndex = Number(optionButton.dataset.searchableSelectIndex);
      const option = select?.options?.[optionIndex];
      if (!select || !input || !option || option.disabled) return;
      option.selected = true;
      select.selectedIndex = optionIndex;
      select.value = option.value;
      input.value = "";
      input.placeholder = optionButton.dataset.searchableSelectLabel || option.textContent.trim() || option.value || searchableSelectPlaceholder(select);
      input.dataset.searchableSelectDisplayLabel = input.placeholder;
      closeSearchableSelect(wrapper);
      if (refocus) input.focus();
      else input.blur();
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      if (!refocus) deferForceCloseDropdownPanels("[data-searchable-select-options]");
    }

    function handleSearchableSelectOptionEvent(event, { refocus = false } = {}) {
      const optionButton = eventClosest(event, "[data-searchable-select-option]");
      if (!optionButton) return false;
      event.preventDefault();
      event.stopPropagation();
      selectSearchableSelectOption(optionButton, { refocus });
      return true;
    }

    function bindSearchableSelectOptionButtons(options) {
      return options;
    }

    function selectSearchableExactMatch(select, input) {
      const query = input?.value?.trim().toLowerCase();
      if (!select || !input || !query) return false;
      const option = [...select.options].find((candidate) => {
        const label = candidate.textContent.trim().toLowerCase();
        return label === query || candidate.value.trim().toLowerCase() === query;
      });
      if (!option || option.disabled || select.value === option.value) return false;
      select.value = option.value;
      input.value = option.textContent.trim() || option.value;
      input.dataset.searchableSelectLastValue = input.value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    function moveSearchableSelectSelection(input, direction) {
      const wrapper = input.closest("[data-searchable-select]");
      const select = searchableSelectNative(wrapper);
      updateSearchableSelect(select, true);
      const optionsPanel = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
      const options = [...(optionsPanel?.querySelectorAll("[data-searchable-select-option]") || [])].filter((option) => !option.hidden && !option.disabled);
      if (!options.length) return;
      const current = options.findIndex((option) => option.classList.contains("active"));
      const next = current < 0 ? (direction > 0 ? 0 : options.length - 1) : (current + direction + options.length) % options.length;
      options.forEach((option) => option.classList.remove("active"));
      options[next].classList.add("active");
      options[next].scrollIntoView({ block: "nearest" });
    }

    function enhanceSearchableSelect(select) {
      if (!select
        || select.multiple
        || select.dataset.searchableSelectSkip === "true"
        || select.closest("thead")
        || select.classList.contains("header-filter-select")
        || select.hasAttribute("data-table-filter")
        || select.closest("[data-filter-combo]")) return;
      if (select.dataset.searchableSelectEnhanced === "true") {
        select.dataset.searchableSelectNative = "true";
        const wrapper = searchableSelectWrapper(select);
        const input = wrapper?.querySelector("[data-searchable-select-input]");
        const toggle = wrapper?.querySelector("[data-searchable-select-toggle]");
        const options = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
        if (document.activeElement === input || options?.hidden === false) {
          input.disabled = select.disabled;
          if (toggle) toggle.disabled = select.disabled;
          updateSearchableSelect(select, document.activeElement === input || options?.hidden === false);
          return;
        }
        syncSearchableSelectDisplay(select);
        return;
      }
      const wrapper = document.createElement("div");
      wrapper.className = "searchable-select";
      wrapper.dataset.searchableSelect = "true";
      select.before(wrapper);
      wrapper.append(select);

      const input = document.createElement("input");
      input.type = "text";
      input.autocomplete = "off";
      input.className = `${select.className || ""} searchable-select-input`.trim();
      input.dataset.searchableSelectInput = "true";
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-expanded", "false");

      const toggle = document.createElement("button");
      toggle.className = "combo-toggle";
      toggle.type = "button";
      toggle.dataset.searchableSelectToggle = "true";
      toggle.setAttribute("aria-label", "Show options");

      const options = document.createElement("div");
      options.className = "combo-options";
      options.dataset.searchableSelectOptions = "true";
      options.setAttribute("role", "listbox");
      options.hidden = true;

      const refreshInputOptions = () => {
        closeSearchableSelects(wrapper);
        closeFilterCombos();
        updateSearchableSelect(select, true);
      };

      input.addEventListener("focus", refreshInputOptions);
      input.addEventListener("click", refreshInputOptions);
      input.addEventListener("input", refreshInputOptions);
      input.addEventListener("keyup", (event) => {
        if (["ArrowDown", "ArrowUp", "Enter", "Escape", "Tab", "Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
        refreshInputOptions();
      });
      input.addEventListener("keydown", (event) => {
        if (event.key === "Tab") {
          closeSearchableSelect(wrapper);
          deferForceCloseDropdownPanels("[data-searchable-select-options]");
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(event.key)) {
          if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) {
            window.setTimeout(refreshInputOptions, 0);
          }
          return;
        }
        if (event.key === "Escape") {
          closeSearchableSelect(wrapper);
          return;
        }
        if (event.key === "Enter") {
          const optionsPanel = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
          const active = optionsPanel?.querySelector("[data-searchable-select-option].active:not([hidden])");
          const firstVisible = optionsPanel?.querySelector("[data-searchable-select-option]:not([hidden]):not(:disabled)");
          const target = active || firstVisible;
          if (target) {
            event.preventDefault();
            event.stopPropagation();
            selectSearchableSelectOption(target, { refocus: true });
          }
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        moveSearchableSelectSelection(input, event.key === "ArrowDown" ? 1 : -1);
      });
      toggle.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        closeSearchableSelects(wrapper);
        closeFilterCombos();
        updateSearchableSelect(select, options.hidden);
        input.focus();
      });
      toggle.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        closeSearchableSelects(wrapper);
        closeFilterCombos();
        updateSearchableSelect(select, options.hidden);
        input.focus();
      });
      wrapper.prepend(input, toggle, options);
      select.classList.add("searchable-select-native");
      select.dataset.searchableSelectNative = "true";
      select.dataset.searchableSelectEnhanced = "true";
      select.tabIndex = -1;
      select.setAttribute("aria-hidden", "true");
      select.addEventListener("change", () => syncSearchableSelectDisplay(select));
      syncSearchableSelectDisplay(select);
    }

    function enhanceSearchableSelects(scope = document) {
      const selects = scope.querySelectorAll ? scope.querySelectorAll("select:not([multiple])") : [];
      selects.forEach(enhanceSearchableSelect);
    }

    let searchableSelectRefreshQueued = false;

    function queueSearchableSelectRefresh() {
      if (searchableSelectRefreshQueued) return;
      searchableSelectRefreshQueued = true;
      requestAnimationFrame(() => {
        searchableSelectRefreshQueued = false;
        enhanceSearchableSelects();
      });
    }

    window.addEventListener("resize", repositionFloatingDropdownPanels);
    window.addEventListener("scroll", repositionFloatingDropdownPanels, true);
    window.addEventListener("beforeunload", () => flushTemplateDeploymentSave());

    function allocationIpContent(row, ip) {
      const record = addressRecord(ip, row);
      if (record.status === "used") {
        return {
          kind: "unassign-ip",
          title: `Unassign ${ip}`,
          body: `
            <div class="detail-grid">
              ${detailItem("Selected subnet", selectedSubnetLabel(row))}
              ${detailItem("IP", ip)}
              ${detailItem("Asset", record.asset)}
              ${detailItem("Device", record.device)}
            </div>
            <p>Unassigning this IP keeps the asset and device in RAPTOR and creates an IP violation until it is reallocated or deleted.</p>`
        };
      }
      const assetOptions = sortedByLabel(filterByAllowedSite(appState.assets)).map((asset) => ({ value: asset.name, label: asset.name }));
      const deviceOptions = assignIpDeviceOptions();
      return {
        kind: "assign-ip",
        title: `Assign ${ip}`,
        body: `
          <div class="two-col">
            <div class="field"><label>Selected subnet</label><input data-field="networkId" value="${escapeHtml(row.dataset.id)}" hidden><input value="${selectedSubnetLabel(row)}" readonly></div>
            <div class="field"><label>IP</label><input data-field="ip" value="${escapeHtml(ip)}" readonly></div>
          </div>
          <div class="two-col">
            ${filterableComboHtml({ label: "Asset", field: "asset", id: "assign-ip-asset", placeholder: "Select or type asset", options: assetOptions })}
            ${filterableComboHtml({ label: "Device", field: "device", id: "assign-ip-device", placeholder: "Select or type device", options: deviceOptions })}
          </div>`
      };
    }

    function assignIpDeviceOptions(assetValue = "") {
      const selectedAsset = resolveAssetByValue(assetValue);
      const devices = selectedAsset
        ? appState.devices.filter((device) => device.assetId === selectedAsset.id)
        : filterByAllowedSite(appState.devices);
      return sortedByLabel(devices).map((device) => ({ value: device.name, label: device.name }));
    }

    function refreshAssignIpDeviceOptions() {
      if (activeModalKind !== "assign-ip") return;
      const deviceInput = document.getElementById("assign-ip-device");
      const deviceCombo = deviceInput?.closest("[data-filter-combo]");
      const optionsPanel = dropdownPanelForOwner(deviceCombo, "[data-filter-combo-options]");
      if (!deviceCombo || !optionsPanel) return;
      const assetValue = fieldValue("asset");
      const selectedAsset = resolveAssetByValue(assetValue);
      const deviceOptions = assignIpDeviceOptions(selectedAsset ? selectedAsset.name : "");
      const currentDeviceValue = fieldValue("device");
      optionsPanel.innerHTML = filterComboOptionsHtml(deviceOptions, selectedAsset ? "No devices on selected asset" : "No matching devices");
      if (selectedAsset && currentDeviceValue) {
        const allowedDeviceNames = new Set(deviceOptions.map((option) => String(option.value || "").toLowerCase()));
        if (!allowedDeviceNames.has(currentDeviceValue.toLowerCase())) {
          clearFilterComboInput("assign-ip-device");
        }
      }
      updateFilterCombo(deviceCombo, false, false);
    }

    function selectedAllocationIps(row = selectedNetworkRow()) {
      pruneSelectedAllocationIps(row);
      return [...selectedBulkAllocationIps].sort((first, second) => ipToNumber(first) - ipToNumber(second));
    }

    function allocationDeviceForIp(ip) {
      return appState.devices.find((device) => device.ip === ip);
    }

    function syncAssetNetworkMetadata(asset, network) {
      if (!asset || !network) return;
      if (!asset.networkId) asset.networkId = network.id;
      asset.status = "Active";
      asset.tenancies = [...new Set([...(asset.tenancies || []), network.tenant].filter(Boolean))];
    }

    function applyAllocationAssetAction(device, assetAction, asset, network) {
      if (assetAction === "clear") {
        device.assetId = "";
        device.orphan = true;
        return;
      }
      if (assetAction === "set" && asset) {
        device.assetId = asset.id;
        device.site = asset.site || device.site;
        device.orphan = false;
        syncAssetNetworkMetadata(asset, network);
      }
    }

    function isOrphanedDevice(device) {
      return Boolean(device && (device.orphan || !device.assetId));
    }

    function bulkAllocationDeviceSourceOptions() {
      const orphanedDevices = filterByAllowedSite(appState.devices)
        .filter(isOrphanedDevice)
        .sort((first, second) => alphabeticalCompare(first.name, second.name))
        .map((device) => ({
          value: `orphan:${device.id}`,
          label: `${device.name} (orphaned device)`,
          matchText: `${device.name} ${device.equipment || ""} ${device.ip || ""} orphaned device`
        }));
      const templateOptions = sortedByLabel(appState.deviceTemplates).map((template) => ({
        value: `template:${template.id}`,
        label: `${template.name} (device type)`,
        matchText: `${template.name} ${template.tla || ""} ${template.description || ""} device type`
      }));
      return [...orphanedDevices, ...templateOptions].sort((first, second) => alphabeticalCompare(first.label, second.label));
    }

    function resolveBulkAllocationDeviceSource(value) {
      const [kind, ...idParts] = String(value || "").split(":");
      const id = idParts.join(":");
      if (kind === "orphan") {
        const device = appState.devices.find((item) => item.id === id);
        return isOrphanedDevice(device) ? { kind, device } : null;
      }
      if (kind === "template") {
        const template = findDeviceTemplate(id);
        return template ? { kind, template } : null;
      }
      return null;
    }

    function applyTemplateToAllocationDevice(device, template, network, name = "") {
      if (!device || !template) return;
      if (name) device.name = name;
      device.equipment = template.name || device.equipment || "Unknown";
      device.deviceTemplateId = template.id || device.deviceTemplateId || "";
      device.function = network?.function || device.function || template.name || "";
      device.firmware = targetFirmwareForDevice({ model: device.model || "", equipment: template.name || device.equipment || "Unknown" });
    }

    function openBulkEditAllocations() {
      if (!canUse("technologySpecialist")) return;
      const row = selectedNetworkRow();
      const ips = selectedAllocationIps(row);
      if (!row || !ips.length) return;
      const usedCount = ips.filter((ip) => allocationDeviceForIp(ip)).length;
      const availableCount = ips.length - usedCount;
      const assetOptions = sortedByLabel(filterByAllowedSite(appState.assets)).map((asset) => ({ value: asset.name, label: asset.name }));
      const deviceSourceOptions = bulkAllocationDeviceSourceOptions();
      activeModalKind = "bulk-edit-allocations";
      activeEditId = "";
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Assign / edit ${ips.length} selected IP${ips.length === 1 ? "" : "s"}`;
      modalBody.innerHTML = `
        <div class="detail-grid">
          ${detailItem("Selected subnet", selectedSubnetLabel(row))}
          ${detailItem("Selected IPs", String(ips.length))}
          ${detailItem("Available", String(availableCount))}
          ${detailItem("Assigned", String(usedCount))}
        </div>
        <div class="form-note">Available IPs create one device per IP. For multiple IPs, the device name uses the prefix plus the last octet.</div>
        <div class="two-col">
          <div class="field"><label>Asset action</label><select data-field="assetAction"><option value="leave">Leave existing / new unassigned</option><option value="set">Set asset</option><option value="clear">Clear asset</option></select></div>
          ${filterableComboHtml({ label: "Asset", field: "asset", id: "bulk-allocation-asset", placeholder: "Select or type asset", options: assetOptions })}
        </div>
        <div class="two-col">
          <div class="field"><label>Device action</label><select data-field="deviceAction"><option value="leave">Leave assigned devices</option><option value="rename">Use selected orphan/template</option></select></div>
          ${filterableComboHtml({ label: "Device source", field: "deviceSource", id: "bulk-allocation-device-source", placeholder: "Select orphaned device or template", options: deviceSourceOptions, freeText: false, emptyText: "No orphaned devices or templates" })}
        </div>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "APPLY";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function openAllocationDetails(row, ip) {
      const record = addressRecord(ip, row);
      const label = record.label || statusLabel(record.status);
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `${ip} assignment`;
      modalBody.innerHTML = `
        <div class="detail-grid">
          ${detailItem("Selected subnet", selectedSubnetLabel(row))}
          ${detailItem("IP", ip)}
          ${detailItem("Status", label)}
          ${detailItem("Asset", record.asset)}
          ${detailItem("Device", record.device)}
        </div>`;
      modalConfirm.hidden = true;
      modalCancel.textContent = "Close";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function violationExplanation(issue = "") {
      if (!issue) return "";
      if (issue.includes("VRF missing")) {
        return "This network has no matching VRF record, so routing ownership is incomplete for this subnet.";
      }
      if (issue.includes("Missing configured device")) {
        return "Unexpected device's assigned to asset";
      }
      if (issue.includes("One or more devices")) {
        return "At least one linked device has an invalid IP allocation. Open the linked device for the exact IP issue.";
      }
      if (issue.includes("Device IP not configured")) {
        return "The device IP is not configured against a network assigned to the same site as the device.";
      }
      if (issue.includes("network, gateway, or broadcast")) {
        return "The device is using an address reserved for the subnet network, gateway, or broadcast value.";
      }
      if (issue.includes("outside assigned network")) {
        return "The device IP does not fall inside the selected VLAN / CIDR subnet.";
      }
      if (issue.includes("No IP assigned")) {
        return "The device is linked but has no IP allocation.";
      }
      if (issue.includes("No devices assigned")) {
        return "This asset currently has no linked devices.";
      }
      return issue;
    }

    function violationInfo(issue = "") {
      return issue ? `<span class="violation-info" title="${escapeHtml(violationExplanation(issue))}" aria-label="${escapeHtml(violationExplanation(issue))}">i</span>` : "";
    }

    function violationFieldClass(issue = "") {
      return issue ? " violation-field" : "";
    }

    function deviceIssueFieldParts(issue = "") {
      const networkIssue = issue.includes("Network") || issue.includes("VRF missing") ? issue : "";
      return {
        networkIssue,
        ipIssue: issue && !networkIssue ? issue : ""
      };
    }

    function setViolationFieldState(field, labelText, issue = "") {
      if (!field) return;
      field.classList.toggle("violation-field", Boolean(issue));
      const label = field.querySelector("label");
      if (!label) return;
      label.querySelectorAll(".violation-info").forEach((item) => item.remove());
      if (!label.textContent.trim().startsWith(labelText)) label.textContent = labelText;
      if (issue) label.insertAdjacentHTML("beforeend", violationInfo(issue));
    }

    function refreshDeviceEditViolationState(scope = modalBody) {
      const networkField = scope.querySelector('[data-field="networkId"]')?.closest(".field");
      const ipField = scope.querySelector('[data-field="ip"]')?.closest(".field");
      const draft = {
        networkId: scope.querySelector('[data-field="networkId"]')?.value || "",
        ip: scope.querySelector('[data-field="ip"]')?.value.trim() || ""
      };
      const { networkIssue, ipIssue } = deviceIssueFieldParts(draftDeviceIpIssue(draft));
      setViolationFieldState(networkField, "Network", networkIssue);
      setViolationFieldState(ipField, "IP", ipIssue);
    }

    function setupDeviceEditViolationRefresh(scope = modalBody) {
      const refresh = () => refreshDeviceEditViolationState(scope);
      ["networkId", "ip"].forEach((fieldName) => {
        const control = scope.querySelector(`[data-field="${fieldName}"]`);
        control?.addEventListener("input", refresh);
        control?.addEventListener("change", refresh);
      });
      refresh();
    }

    function templateMismatchInfo(issue = "") {
      return issue ? `<span class="template-mismatch-info" title="${escapeHtml(issue)}" aria-label="${escapeHtml(issue)}">i</span>` : "";
    }

    function templateMismatchFieldClass(issue = "") {
      return issue ? " template-mismatch-field" : "";
    }

    function detailItem(label, value, issue = "") {
      return `<div class="detail-item${violationFieldClass(issue)}"><span>${label}${violationInfo(issue)}</span><strong>${value}</strong></div>`;
    }

    function modalDeleteAction(kind, label, minRole = "technologyTechnician") {
      return `
        <div class="modal-delete-row">
          <button class="btn danger" type="button" data-delete-current="${escapeHtml(kind)}" data-min-role-action="${escapeHtml(minRole)}">${escapeHtml(label)}</button>
        </div>`;
    }

    const modalKindsWithFooterDelete = new Set([
      "asset-devices",
      "edit-site",
      "edit-tenant",
      "edit-vrf",
      "edit-network",
      "edit-asset",
      "edit-device",
      "edit-asset-template",
      "edit-device-template",
      "edit-firmware",
      "edit-role-map"
    ]);

    function syncModalActionButtons() {
      const existingDeleteButton = modalActions.querySelector("[data-delete-current]");
      const deleteRow = modalBody.querySelector(".modal-delete-row");
      const deleteButton = deleteRow?.querySelector("[data-delete-current]");
      if (deleteRow) deleteRow.remove();
      if (deleteButton) {
        if (existingDeleteButton) existingDeleteButton.remove();
        if (["asset", "device"].includes(deleteButton.dataset.deleteCurrent)) {
          deleteButton.textContent = "DELETE";
        }
        deleteButton.classList.add("modal-action-delete");
        modalActions.insertBefore(deleteButton, modalCancel);
      } else if (!modalKindsWithFooterDelete.has(activeModalKind) && existingDeleteButton) {
        existingDeleteButton.remove();
      }
      applyActionButtonAccess(modalActions);
    }

    const modalActionObserver = new MutationObserver(syncModalActionButtons);
    modalActionObserver.observe(modalBody, { childList: true });

    function handleDeleteCurrentButton(deleteCurrentButton) {
      if (!deleteCurrentButton) return false;
      const kind = deleteCurrentButton.dataset.deleteCurrent;
      if (kind === "site" && canUse("technologySuperAdmin")) deleteSite(activeEditId);
      if (kind === "tenant" && canUse("technologySpecialist")) deleteTenant(activeEditId);
      if (kind === "vrf" && canUse("technologySpecialist")) deleteVrf(activeEditId);
      if (kind === "network" && canUse("technologySpecialist")) deleteNetwork(activeEditId);
      if (kind === "asset-template" && canUse("technologySuperAdmin")) deleteAssetTemplate(activeEditId);
      if (kind === "device-template" && canUse("technologySuperAdmin")) deleteDeviceTemplate(activeEditId);
      if (kind === "firmware" && canUse("technologySuperAdmin")) deleteFirmwareTarget(activeEditId);
      if (kind === "role-map" && canUse("technologySuperAdmin")) deleteRoleMap(activeEditId);
      if (kind === "asset" && canUse("technologyTechnician")) deleteAsset(activeEditId);
      if (kind === "device" && canUse("technologyTechnician")) deleteDevice(activeEditId);
      return true;
    }

    function networkDetailsContent(row) {
      const stats = allocationStats(row);
      const network = findNetwork(row.dataset.id);
      const vrfIssue = network && networkHasMissingVrf(network) ? `VRF missing for ${network.network}${network.subnet}` : "";
      const isLteNetwork = String(row.dataset.tenant || "").trim().toLowerCase() === "lte";
      return `
        <div class="detail-grid">
          ${detailItem("Network Address", row.dataset.network)}
          ${detailItem("Subnet", subnetMaskFromPrefix(row.dataset.subnet))}
          ${detailItem("Gateway", row.dataset.gateway)}
          ${detailItem("Broadcast Address", broadcastAddress(row))}
          ${detailItem("Tenant", row.dataset.tenant)}
          ${detailItem("VRF Name", row.dataset.vrf || "Missing", vrfIssue)}
          ${detailItem("VLAN #", row.dataset.vlan)}
          ${detailItem("VLAN Name", row.dataset.vlanName)}
          ${detailItem("IPs Available", stats.availableCount)}
          ${detailItem("Utilisation", `${row.dataset.util}%`)}
          ${isLteNetwork ? detailItem("APN", row.dataset.apn || "-") : ""}
        </div>`;
    }

    function networkDetailsRowFromRecord(network) {
      const row = document.createElement("tr");
      row.dataset.id = network.id || "";
      row.dataset.site = network.site || "";
      row.dataset.tenant = network.tenant || "";
      row.dataset.vrf = network.vrf || "";
      row.dataset.network = network.network || "";
      row.dataset.subnet = network.subnet || "";
      row.dataset.gateway = network.gateway || "";
      row.dataset.vlan = network.vlan || "";
      row.dataset.vlanName = network.vlanName || "";
      row.dataset.function = network.function || "";
      row.dataset.util = String(networkUtilisation(network));
      row.dataset.apn = network.apn || "";
      return row;
    }

    function openNetworkDetails(row) {
      modalTitle.textContent = `${selectedSubnetLabel(row)} details`;
      modalBody.innerHTML = networkDetailsContent(row);
      modalConfirm.hidden = true;
      modalCancel.textContent = "Close";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function openEditSite(id) {
      const site = appState.sites.find((item) => item.id === id);
      if (!site) return;
      activeModalKind = "edit-site";
      activeEditId = id;
      modalTitle.textContent = `Edit ${site.name}`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Site name</label><input data-field="name" value="${escapeHtml(site.name)}"></div>
          <div class="field"><label>Site TLA</label><input data-field="tla" maxlength="3" value="${escapeHtml(site.tla || siteTla(site.name))}"></div>
        </div>
        <div class="field"><label>Description</label><textarea data-field="description">${escapeHtml(site.description || "")}</textarea></div>
        ${modalDeleteAction("site", "DELETE SITE", "technologySuperAdmin")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
    }

    function openEditTenant(id) {
      const tenant = appState.tenants.find((item) => item.id === id);
      if (!tenant) return;
      activeModalKind = "edit-tenant";
      activeEditId = id;
      modalTitle.textContent = `Edit ${tenantDisplayName(tenant)}`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Tenant Name</label><input data-field="displayName" value="${escapeHtml(tenantDisplayName(tenant))}"></div>
          <div class="field"><label>Tenant TLA</label><input data-field="name" value="${escapeHtml(tenant.name)}"></div>
        </div>
        <div class="field"><label>Description</label><textarea data-field="description">${escapeHtml(tenant.description)}</textarea></div>
        ${modalDeleteAction("tenant", "DELETE TENANT", "technologySpecialist")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
    }

    function openEditVrf(name) {
      const vrf = withVrfDefaults(appState).vrfs.find((item) => item.name === name) || { id: vrfId(name), name, site: defaultAssetSite(), description: "" };
      activeModalKind = "edit-vrf";
      activeEditId = name;
      modalTitle.textContent = `Edit ${vrf.name}`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>VRF name</label><input data-field="name" value="${escapeHtml(vrf.name)}"></div>
          <div class="field"><label>Site</label><select data-field="site"${siteSelectAttributes()}>${siteOptionsHtml(vrf.site || siteForVrf(vrf.name, appState.networks) || defaultAssetSite())}</select></div>
        </div>
        <div class="field"><label>Description</label><textarea data-field="description">${escapeHtml(vrf.description || "")}</textarea></div>
        ${modalDeleteAction("vrf", "DELETE VRF", "technologySpecialist")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
    }

    function openEditNetwork(id) {
      const network = findNetwork(id);
      if (!network) return;
      const vrfIssue = networkHasMissingVrf(network) ? `VRF missing for ${network.network}${network.subnet}` : "";
      activeModalKind = "edit-network";
      activeEditId = id;
      modalTitle.textContent = "Edit Network";
      modalBody.innerHTML = `
        ${networkModalFieldsHtml(network, { vrfIssue })}
        ${modalDeleteAction("network", "DELETE NETWORK", "technologySpecialist")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      setupNetworkModalFields();
      applyActionButtonAccess(modalBody);
    }

    function openEditAsset(id) {
      const asset = findAsset(id);
      if (!asset) return;
      const issue = assetIpIssue(asset);
      const templateIssue = issue.includes("Missing configured device") || issue.includes("No devices assigned") ? issue : "";
      const template = templateForAsset(asset);
      const templateId = template?.id || asset.templateId || "";
      activeModalKind = "edit-asset";
      activeEditId = id;
      modalShell.classList.add("asset-builder-modal");
      modalShell.classList.remove("wide-modal", "workspace-modal");
      modalTitle.textContent = `Edit ${asset.name}`;
      modalBody.innerHTML = `
        ${assetNameTemplateFieldsHtml({
          value: asset.name,
          placeholder: "Asset name",
          site: asset.site,
          templateFieldHtml: `<div class="field${violationFieldClass(templateIssue)}">
            <label>Asset template${violationInfo(templateIssue)}</label>
            <select data-field="assetTemplateId">${assetTemplateOptionsHtml(templateId, true, asset.site)}</select>
          </div>`
        })}
        <div class="asset-device-builder" id="asset-device-builder">
          <div class="asset-device-builder-header">
            <div class="asset-device-builder-title">
              <strong>Devices to update</strong>
              <span>Existing devices are prefilled. Add, remove, or change VLAN and IP before saving.</span>
            </div>
            <button class="btn" type="button" id="add-asset-device-row">Add Device</button>
          </div>
          <div class="asset-device-rows" id="asset-device-rows"></div>
        </div>
        ${modalDeleteAction("asset", "DELETE ASSET", "technologyTechnician")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      setupAssetBuilder({ asset });
      applyActionButtonAccess(modalBody);
    }

    function deviceInterfaceRowHtml(item, index, device, site) {
      const primaryNetwork = findNetwork(device.networkId);
      const savedNetwork = findNetwork(item.networkId);
      const network = savedNetwork || interfaceNetworkForSite(item, site, device.networkId);
      const matchesPrimary = network?.id && network.id === device.networkId
        || (item.vlan && primaryNetwork?.vlan && String(item.vlan) === String(primaryNetwork.vlan));
      const ip = item.ip || (matchesPrimary ? device.ip : "");
      const networkId = network?.id || "";
      return `
          <div class="device-interface-row" data-device-interface-index="${index}" data-interface-vlan="${escapeHtml(network?.vlan || item.vlan || "")}" data-interface-description="${escapeHtml(item.description || "")}" data-interface-network-id="${escapeHtml(networkId)}">
            <div class="field interface-name-field">
              <label>Interface Name</label>
              <input data-interface-field="interfaceName" value="${escapeHtml(item.interfaceName || item.name || `Interface ${index + 1}`)}" placeholder="Interface name">
            </div>
            <div class="field">
              <label>VLAN / CIDR subnet</label>
              <select data-interface-field="networkId">${networkOptionsHtml(networkId, site, true)}</select>
            </div>
            <div class="field">
              <label>IP Address</label>
              <select data-interface-field="ip">${deviceIpSelectOptionsHtml(networkId, ip, device.id || "manual-device")}</select>
            </div>
            <div class="field">
              <label>Tenant</label>
              <input data-interface-field="tenant" value="${escapeHtml(network?.tenant || item.tenant || "")}" readonly placeholder="Tenant">
            </div>
            <div class="device-interface-actions">
              <button class="btn danger" type="button" data-remove-device-interface>Remove</button>
            </div>
          </div>`;
    }

    function deviceInterfaceEditorRowsHtml(device, template) {
      const templateRows = templateInterfaceRows(template);
      if (templateRows.length <= 1) return "";
      const savedRows = Array.isArray(device?.interfaces) ? device.interfaces : [];
      const rowCount = Math.max(templateRows.length, savedRows.length);
      const site = device.site || findAsset(device.assetId)?.site || findNetwork(device.networkId)?.site || defaultAssetSite();
      const rows = Array.from({ length: rowCount }, (_, index) => {
        const templateRow = templateRows[index] || {};
        const saved = savedRows[index] || savedDeviceInterface(device, templateRow, index);
        return {
          interfaceName: saved.interfaceName || saved.name || templateRow.name || `Interface ${index + 1}`,
          vlan: saved.vlan || templateRow.vlan || "",
          description: saved.description || templateRow.description || "",
          networkId: saved.networkId || "",
          ip: saved.ip || "",
          tenant: saved.tenant || ""
        };
      });
      return `
        <div class="device-interface-editor">
          <div class="device-interface-toolbar">
            <strong>Interfaces</strong>
            <button class="btn compact" type="button" data-add-device-interface>Add Interface</button>
          </div>
          <div class="device-interface-rows">
            ${rows.map((item, index) => deviceInterfaceRowHtml(item, index, device, site)).join("")}
          </div>
        </div>`;
    }

    function interfaceValuesFromEditor(editor) {
      return [...(editor?.querySelectorAll("[data-device-interface-index]") || [])].map((row, index) => ({
        interfaceName: row.querySelector('[data-interface-field="interfaceName"]')?.value.trim() || `Interface ${index + 1}`,
        vlan: findNetwork(row.querySelector('[data-interface-field="networkId"]')?.value || row.dataset.interfaceNetworkId || "")?.vlan || row.dataset.interfaceVlan || "",
        description: row.dataset.interfaceDescription || "",
        networkId: row.querySelector('[data-interface-field="networkId"]')?.value || row.dataset.interfaceNetworkId || "",
        ip: row.querySelector('[data-interface-field="ip"]')?.value.trim() || "",
        tenant: row.querySelector('[data-interface-field="tenant"]')?.value.trim() || "",
        deviceName: row.querySelector('[data-interface-field="deviceName"]')?.value.trim() || ""
      }));
    }

    function deviceInterfaceValuesFromScope(scope, device, template, primaryIp, primaryNetworkId) {
      const rows = [...scope.querySelectorAll("[data-device-interface-index]")];
      if (!rows.length) return [];
      const primaryNetwork = findNetwork(primaryNetworkId);
      return rows.map((row, index) => ({
        interfaceName: row.querySelector('[data-interface-field="interfaceName"]')?.value.trim() || `Interface ${index + 1}`,
        vlan: findNetwork(row.querySelector('[data-interface-field="networkId"]')?.value || row.dataset.interfaceNetworkId || "")?.vlan || row.dataset.interfaceVlan || "",
        description: row.dataset.interfaceDescription || "",
        networkId: row.querySelector('[data-interface-field="networkId"]')?.value || row.dataset.interfaceNetworkId || (index === 0 ? primaryNetworkId : ""),
        ip: row.querySelector('[data-interface-field="ip"]')?.value.trim() || (row.dataset.interfaceNetworkId === primaryNetworkId || (row.dataset.interfaceVlan && primaryNetwork?.vlan && row.dataset.interfaceVlan === String(primaryNetwork.vlan)) ? primaryIp : ""),
        tenant: row.querySelector('[data-interface-field="tenant"]')?.value.trim() || findNetwork(row.querySelector('[data-interface-field="networkId"]')?.value || row.dataset.interfaceNetworkId || "")?.tenant || "",
        deviceName: device?.name || scopedFieldValue(scope, "name")
      }));
    }

    function deviceScopeRequiresImsi(scope, template, networkId) {
      const imsiInput = scope.querySelector('[data-field="imsi"]');
      const interfaceEditor = scope.querySelector("#device-interface-editor");
      return deviceRequiresImsi({
        network: findNetwork(networkId || scopedFieldValue(scope, "networkId")),
        template,
        value: imsiInput?.value || "",
        interfaces: interfaceValuesFromEditor(interfaceEditor)
      });
    }

    function syncDeviceImsiField(scope, template = null, networkId = "") {
      const slot = scope.querySelector("[data-device-imsi-slot]");
      const imsiInput = scope.querySelector('[data-field="imsi"]');
      if (!slot || !imsiInput) return;
      imsiInput.value = normaliseImsi(imsiInput.value);
      const shouldShow = deviceScopeRequiresImsi(scope, template, networkId);
      const row = slot.closest("[data-device-imsi-row]");
      if (row) row.hidden = !shouldShow;
      slot.classList.toggle("imsi-slot-empty", !shouldShow);
      imsiInput.disabled = !shouldShow;
      imsiInput.setAttribute("aria-hidden", shouldShow ? "false" : "true");
    }

    function deviceImsiFromScope(scope, template, networkId) {
      const imsiInput = scope.querySelector('[data-field="imsi"]');
      if (!imsiInput) return "";
      const imsi = normaliseImsi(imsiInput.value);
      imsiInput.value = imsi;
      return deviceScopeRequiresImsi(scope, template, networkId) ? imsi : "";
    }

    function validateDeviceInterfaceValues(rows, { deviceId = "" } = {}) {
      const seen = new Set();
      for (const item of rows) {
        if (!item.ip) continue;
        const network = findNetwork(item.networkId);
        if (!network) return `${item.interfaceName} needs a matching VLAN / CIDR subnet before assigning an IP.`;
        if (!isValidIp(item.ip)) return `${item.ip} is not a valid IPv4 address.`;
        if (!ipInNetwork(item.ip, network)) return `${item.ip} is outside ${networkLabel(network)}.`;
        if (isSystemIpForNetwork(item.ip, network)) return `${item.ip} is the network, gateway, or broadcast address and cannot be allocated.`;
        if (seen.has(item.ip) || ipUsedByOtherDevice(item.ip, { deviceId })) return `${item.ip} is already used or duplicated on this device.`;
        seen.add(item.ip);
      }
      return "";
    }

    function deviceEditFormHtml(device, { ipListId = "edit-device-ip-options", includeDelete = true } = {}) {
      const issue = deviceIpIssue(device);
      const networkIssue = issue.includes("Network") || issue.includes("VRF missing") ? issue : "";
      const ipIssue = issue && !networkIssue ? issue : "";
      const template = deviceTemplateForDevice(device);
      const usesInterfaceNetworking = templateUsesInterfaceNetworking(template);
      const deviceSite = device.site || findAsset(device.assetId)?.site || findNetwork(device.networkId)?.site || defaultAssetSite();
      const softIssues = deviceSoftIssues(device);
      const deviceTypeIssue = softIssues.find((item) => item.key === "unknown-device")?.label || "";
      const assetIssue = softIssues.find((item) => item.key === "no-asset")?.label || "";
      return `
        <div class="two-col">
          <div class="field"><label>Device name</label><input data-field="name" value="${escapeHtml(device.name)}"></div>
          <div class="field${templateMismatchFieldClass(deviceTypeIssue)}"><label>Device Type${templateMismatchInfo(deviceTypeIssue)}</label><select data-field="deviceTemplateId">${deviceTemplateOptionsHtml(template?.id || device.deviceTemplateId || "", !template, deviceSite)}</select></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Device Model</label><input data-field="model" value="${escapeHtml(device.model || "")}" list="device-model-options" placeholder="Device model">${deviceModelDatalistHtml("device-model-options")}</div>
          <div class="field${templateMismatchFieldClass(assetIssue)}"><label>Asset${templateMismatchInfo(assetIssue)}</label><select data-field="assetId">${assetOptionsHtml(device.assetId)}</select></div>
        </div>
        <div data-primary-network-fields${usesInterfaceNetworking ? " hidden" : ""}>
          <div class="two-col">
            <div class="field${violationFieldClass(networkIssue)}"><label>Network${violationInfo(networkIssue)}</label><select data-field="networkId">${networkOptionsHtml(device.networkId)}</select></div>
            <div class="field"><label>Tenant</label><select data-field="tenant">${tenantOptionsHtml(device.tenant)}</select></div>
          </div>
          <div class="two-col">
            <div class="field${violationFieldClass(ipIssue)}"><label>IP${violationInfo(ipIssue)}</label><select data-field="ip">${deviceIpSelectOptionsHtml(device.networkId, device.ip, device.id)}</select></div>
          </div>
        </div>
        <div class="two-col device-imsi-row" data-device-imsi-row hidden>
          ${deviceImsiSlotHtml(device.imsi || "")}
        </div>
        <div id="device-interface-editor">${deviceInterfaceEditorRowsHtml(device, template)}</div>
        <div class="field"><label>Target firmware</label><input data-field="targetFirmware" value="${escapeHtml(targetFirmwareForDevice(device))}" readonly></div>
        ${includeDelete ? modalDeleteAction("device", "DELETE DEVICE", "technologyTechnician") : ""}`;
    }

    function draftDeviceEditorValue(draft, device) {
      return {
        ...device,
        name: draft.name || device.name,
        equipment: draft.equipment || device.equipment,
        model: draft.model || device.model || "",
        deviceTemplateId: draft.templateId || device.deviceTemplateId || "",
        assetId: device.assetId || "",
        site: findNetwork(draft.networkId)?.site || device.site || fieldValue("site") || "",
        tenant: draft.tenant || device.tenant || "",
        function: draft.function || device.function || "",
        ip: draft.ip || device.ip || "",
        imsi: normaliseImsi(draft.imsi || device.imsi || ""),
        requiresImsi: Boolean(draft.requiresImsi || device.requiresImsi),
        networkId: draft.networkId || device.networkId || "",
        vlan: findNetwork(draft.networkId)?.vlan || device.vlan || "",
        interfaces: Array.isArray(draft.interfaces) && draft.interfaces.length ? draft.interfaces : device.interfaces,
        orphan: device.orphan
      };
    }

    function closeNestedDeviceEditor() {
      document.getElementById("nested-device-editor-backdrop")?.remove();
      nestedDeviceDraftId = "";
    }

    function syncDraftFromDevice(deviceId) {
      const draft = activeAssetDeviceDrafts.find((item) => item.deviceId === deviceId);
      const device = appState.devices.find((item) => item.id === deviceId);
      if (!draft || !device) return;
      const template = deviceTemplateForDevice(device);
      const network = findNetwork(device.networkId);
      Object.assign(draft, {
        templateId: template?.id || device.deviceTemplateId || "",
        networkId: network?.id || device.networkId || "",
        ip: device.ip || "",
        name: device.name || "",
        manualName: true,
        equipment: device.equipment || template?.name || "Unknown",
        model: device.model || "",
        tenant: device.tenant || network?.tenant || "",
        function: device.function || network?.function || template?.name || "",
        imsi: normaliseImsi(device.imsi || ""),
        requiresImsi: Boolean(device.requiresImsi || deviceTemplateRequiresImsi(template)),
        firmware: targetFirmwareForDevice({ model: device.model || "", equipment: device.equipment || template?.name || "Unknown" }),
        interfaces: buildDraftInterfaceRows(template, device, device.site || network?.site || "", {
          networkId: network?.id || device.networkId || "",
          ip: device.ip || "",
          name: device.name || ""
        }, new Set(), new Set(), findAsset(device.assetId)?.name || "")
      });
    }

    function openDraftDeviceEditor(draftId) {
      const draft = activeAssetDeviceDrafts.find((item) => item.id === draftId);
      const device = appState.devices.find((item) => item.id === draft?.deviceId);
      if (!draft) return;
      const draftDevice = device || {
        id: "",
        name: draft.name || "",
        equipment: draft.equipment || "Unknown",
        model: draft.model || "",
        deviceTemplateId: draft.templateId || "",
        assetId: "",
        site: fieldValue("site") || defaultAssetSite(),
        tenant: draft.tenant || "",
        function: draft.function || "",
        ip: draft.ip || "",
        imsi: normaliseImsi(draft.imsi || ""),
        requiresImsi: Boolean(draft.requiresImsi),
        networkId: draft.networkId || "",
        interfaces: draft.interfaces || [],
        orphan: false
      };
      nestedDeviceDraftId = draft.id;
      closeNestedDeviceEditor();
      nestedDeviceDraftId = draft.id;
      modalBackdrop.insertAdjacentHTML("beforeend", `
        <div class="nested-modal-backdrop" id="nested-device-editor-backdrop">
          <section class="modal" role="dialog" aria-modal="true" aria-labelledby="nested-device-editor-title">
            <div class="modal-header">
              <h2 id="nested-device-editor-title">Edit ${escapeHtml(draft.name || draftDevice.name)}</h2>
              <button class="icon-btn" type="button" data-close-nested-device-editor title="Close">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>
              </button>
            </div>
            <div class="modal-body" id="nested-device-editor-body">${deviceEditFormHtml(draftDeviceEditorValue(draft, draftDevice), { ipListId: "nested-device-edit-ip-options", includeDelete: false })}</div>
            <div class="modal-actions">
              <button class="btn" type="button" data-close-nested-device-editor>Cancel</button>
              <button class="btn primary" type="button" data-save-nested-device-editor>SAVE</button>
            </div>
          </section>
        </div>`);
      const nestedBody = document.getElementById("nested-device-editor-body");
      setupDeviceBuilder(nestedBody);
      setupDeviceEditViolationRefresh(nestedBody);
      applyActionButtonAccess(nestedBody);
    }

    function openEditDevice(id) {
      const device = appState.devices.find((item) => item.id === id);
      if (!device) return;
      activeModalKind = "edit-device";
      activeEditId = id;
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Edit ${device.name}`;
      modalBody.innerHTML = deviceEditFormHtml(device);
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
      setupDeviceBuilder();
      setupDeviceEditViolationRefresh();
    }

    function openEditAssetTemplate(id) {
      const template = appState.assetTemplates.find((item) => item.id === id);
      if (!template) return;
      activeModalKind = "edit-asset-template";
      activeEditId = id;
      modalTitle.textContent = `Edit ${template.asset} template`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Asset Type</label><input data-field="asset" value="${escapeHtml(template.asset)}"></div>
          <div class="field"><label>Role</label><input data-field="model" value="${escapeHtml(template.model)}"></div>
        </div>
        <div class="field"><label>Acronym</label><input data-field="acronym" maxlength="12" value="${escapeHtml(template.acronym || "")}" placeholder="DT"></div>
        <label class="toggle-field template-violation-toggle">
          <input type="checkbox" data-field="flagTemplateMismatchViolation" ${template.flagTemplateMismatchViolation === false ? "" : "checked"}>
          Flag asset as a Violation when it does not align to this template
        </label>
        <div class="asset-device-builder" id="template-device-builder">
          <div class="asset-device-builder-header">
            <div class="asset-device-builder-title">
              <strong>Template device types</strong>
              <span>Select each default device type and the VLAN number it should use at any site.</span>
            </div>
            <button class="btn" type="button" id="add-template-device-row">Add Device</button>
          </div>
          <div class="asset-device-rows" id="template-device-rows">${templateDeviceRowsHtml(assetTemplateDeviceRows(template))}</div>
        </div>
        ${modalDeleteAction("asset-template", "DELETE ASSET TEMPLATE", "technologySuperAdmin")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
      setupTemplateDeviceBuilder();
    }

    function openEditDeviceTemplate(id) {
      const existing = appState.deviceTemplates.find((item) => item.id === id);
      if (!existing) return;
      const template = normaliseDeviceTemplate(existing);
      activeModalKind = "edit-device-template";
      activeEditId = id;
      modalShell.classList.add("wide-modal");
      modalTitle.textContent = `Edit ${template.name} template`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Template name</label><input data-field="name" value="${escapeHtml(template.name)}"></div>
          <div class="field"><label>Device Acronym</label><input data-field="tla" maxlength="3" value="${escapeHtml(template.tla || deriveDeviceTla(template.name))}"></div>
        </div>
        <div class="field"><label>Description</label><textarea data-field="description">${escapeHtml(template.description || "")}</textarea></div>
        <label class="toggle-field template-imsi-toggle">
          <input type="checkbox" data-field="requiresImsi" ${deviceTemplateRequiresImsi(template) ? "checked" : ""}>
          Requires SIM / IMSI
        </label>
        <div class="asset-device-builder" id="template-interface-builder">
          <div class="asset-device-builder-header">
            <div class="asset-device-builder-title">
              <strong>Network interfaces</strong>
              <span>Add management, SVI, or application interfaces that this template normally requires.</span>
            </div>
            <button class="btn" type="button" id="add-template-interface-row">Add Interface</button>
          </div>
          <div class="asset-device-rows" id="template-interface-rows">${templateInterfaceRowsHtml(template.interfaces)}</div>
        </div>
        ${modalDeleteAction("device-template", "DELETE DEVICE TEMPLATE", "technologySuperAdmin")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
      setupTemplateInterfaceBuilder();
    }

    function openEditFirmware(id) {
      const target = appState.firmwareTargets.find((item) => item.id === id);
      if (!target) return;
      const model = firmwareTargetModel(target);
      activeModalKind = "edit-firmware";
      activeEditId = id;
      modalTitle.textContent = `Edit ${model} firmware`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Model</label><input data-field="equipment" value="${escapeHtml(model)}" list="firmware-edit-equipment-options">${deviceModelDatalistHtml("firmware-edit-equipment-options")}</div>
          <div class="field"><label>Desired version</label><input data-field="version" value="${escapeHtml(target.version)}"></div>
        </div>
        <div class="field"><label>Sites</label><select data-field="sites"${siteScopeSelectAttributes()}>${siteScopeOptionsHtml(target.sites || "All Sites")}</select></div>
        ${modalDeleteAction("firmware", "DELETE FIRMWARE TARGET", "technologySuperAdmin")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
    }

    function openCreateFirmwareForModel(model) {
      if (!canUse("technologySuperAdmin")) return;
      openModal("create-firmware");
      const modelInput = modalBody.querySelector('[data-field="equipment"]');
      if (modelInput) modelInput.value = model || "";
      if (model) modalTitle.textContent = `Create ${model} firmware target`;
    }

    function openEditRoleMap(id) {
      if (!canUse("technologySuperAdmin")) return;
      appState.rbac = normaliseRbac(appState.rbac);
      const mapping = appState.rbac.mappings.find((item) => item.id === id);
      if (!mapping) return;
      activeModalKind = "edit-role-map";
      activeEditId = id;
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Edit ${mapping.groupName || "RBAC mapping"}`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Site / Scope</label><select data-field="scope">${siteScopeOptionsHtml(mapping.scope || "All Sites")}</select></div>
          <div class="field"><label>RAPTOR Role</label><select data-field="roleId">${roleOptionsHtml(mapping.roleId)}</select></div>
        </div>
        <div class="two-col">
          <div class="field"><label>AD / Entra Group</label><input data-field="groupName" value="${escapeHtml(mapping.groupName || "")}" placeholder="RAPTOR-CLB-Technology-Technician"></div>
          <div class="field"><label>Group Object ID</label><input data-field="groupObjectId" value="${escapeHtml(mapping.groupObjectId || "TBC")}"></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Auth Source</label><select data-field="authSource">${optionHtml(["AD / Entra ID", "FMGOPS"], mapping.authSource || "AD / Entra ID")}</select></div>
          <div class="field"><label>Status</label><select data-field="status">${optionHtml(["Planned", "Active", "Paused"], mapping.status || "Planned")}</select></div>
        </div>
        ${modalDeleteAction("role-map", "DELETE RBAC", "technologySuperAdmin")}`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      applyActionButtonAccess(modalBody);
    }

    function openModal(kind, rangeLabel) {
      const writeModalKinds = new Set(["asset", "device", "assign-range", "rename-asset", "push-configs"]);
      if (writeModalKinds.has(kind) && !canUse("technologyTechnician")) return;
      activeModalKind = kind;
      activeModalRange = rangeLabel || "";
      clearScopedFormError(modalBody);
      modalShell.classList.toggle("asset-builder-modal", kind === "asset");
      modalShell.classList.toggle("wide-modal", false);
      modalShell.classList.remove("workspace-modal");
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      if (kind === "assign-range") {
        const row = selectedNetworkRow();
        if (!row) return;
        const allocationContent = allocationIpContent(row, rangeLabel);
        activeModalKind = allocationContent.kind;
        modalTitle.textContent = allocationContent.title;
        modalBody.innerHTML = allocationContent.body;
        modalConfirm.textContent = allocationContent.kind === "unassign-ip" ? "UNASSIGN" : "ALLOCATE";
        modalBackdrop.classList.add("open");
        modalBackdrop.setAttribute("aria-hidden", "false");
        refreshAssignIpDeviceOptions();
        return;
      }

      const contentDefinition = modalContent[kind];
      const content = typeof contentDefinition === "function" ? contentDefinition() : contentDefinition || {
        title: "Assign address range",
        body: `
          <div class="field"><label>IP</label><input data-field="ip" value="${rangeLabel || ""}"></div>
          <div class="two-col">
            <div class="field"><label>Asset</label><input data-field="asset" placeholder="Select or type asset"></div>
            <div class="field"><label>Tenant</label><select data-field="tenant">${tenantOptionsHtml()}</select></div>
          </div>
          <div class="field"><label>Device</label><input data-field="device" placeholder="Select or type device"></div>`
      };
      modalTitle.textContent = content.title;
      modalBody.innerHTML = content.body;
      modalShell.classList.toggle("wide-modal", kind === "create-equipment");
      if (kind === "import-ipam") modalConfirm.textContent = "VALIDATE CSV";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      if (kind === "asset") setupAssetBuilder();
      if (kind === "device") setupDeviceBuilder();
      if (kind === "create-network") setupNetworkModalFields();
      if (kind === "create-asset-template") {
        setupTemplateDeviceBuilder();
      }
      if (kind === "create-equipment") {
        setupTemplateInterfaceBuilder();
      }
    }

    function closeModal() {
      closeSearchableSelects();
      closeFilterCombos();
      closeNestedDeviceEditor();
      clearScopedFormError(modalBody);
      modalBackdrop.classList.remove("open");
      modalShell.classList.remove("asset-builder-modal");
      modalShell.classList.remove("wide-modal");
      modalShell.classList.remove("workspace-modal");
      modalBackdrop.setAttribute("aria-hidden", "true");
      activeModalKind = "";
      activeAssetDeviceDrafts = [];
      pendingConfirmAction = null;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      syncModalActionButtons();
    }

    document.querySelectorAll("[data-modal]").forEach((button) => {
      button.addEventListener("click", () => openModal(button.dataset.modal));
    });

    function openManageRow(row) {
      if (!row) return;
      if (row.dataset.editSite && canUse("technologySuperAdmin")) openEditSite(row.dataset.editSite);
      if (row.dataset.editTenant && canUse("technologySpecialist")) openEditTenant(row.dataset.editTenant);
      if (row.dataset.editVrf && canUse("technologySpecialist")) openEditVrf(row.dataset.editVrf);
      if (row.dataset.editNetwork && canUse("technologySpecialist")) openEditNetwork(row.dataset.editNetwork);
      if (row.dataset.editAssetTemplate && canUse("technologySuperAdmin")) openEditAssetTemplate(row.dataset.editAssetTemplate);
      if (row.dataset.editDeviceTemplate && canUse("technologySuperAdmin")) openEditDeviceTemplate(row.dataset.editDeviceTemplate);
      if (row.dataset.editFirmware && canUse("technologySuperAdmin")) openEditFirmware(row.dataset.editFirmware);
      if (row.dataset.createFirmwareModel && canUse("technologySuperAdmin")) openCreateFirmwareForModel(row.dataset.createFirmwareModel);
      if (row.dataset.editRoleMap && canUse("technologySuperAdmin")) openEditRoleMap(row.dataset.editRoleMap);
    }

    function bindEditableTableRows(tableBodyId) {
      const body = document.getElementById(tableBodyId);
      body.addEventListener("click", (event) => {
        if (event.target.closest("input, button, select, textarea, .select-col, .template-site-toggle")) return;
        openManageRow(event.target.closest("tr"));
      });
      body.addEventListener("keydown", (event) => {
        if (!["Enter", " "].includes(event.key)) return;
        if (event.target.closest("input, button, select, textarea, .select-col, .template-site-toggle")) return;
        const row = event.target.closest("tr");
        if (!row) return;
        event.preventDefault();
        openManageRow(row);
      });
    }

    ["manage-sites-body", "manage-tenants-body", "manage-vrfs-body", "manage-networks-body", "manage-assets-body", "manage-devices-body", "manage-firmware-body", "manage-roles-body"].forEach(bindEditableTableRows);

    document.getElementById("close-modal").addEventListener("click", closeModal);
    modalCancel.addEventListener("click", closeModal);
    modalBackdrop.addEventListener("click", (event) => {
      const deleteCurrentButton = event.target.closest("[data-delete-current]");
      if (handleDeleteCurrentButton(deleteCurrentButton)) return;
      if (event.target.closest("[data-close-nested-device-editor]")) {
        closeNestedDeviceEditor();
        return;
      }
      if (event.target.closest("[data-save-nested-device-editor]")) {
        saveNestedDeviceEditor();
      }
    });
    modalBody.addEventListener("click", (event) => {
      const deleteCurrentButton = event.target.closest("[data-delete-current]");
      if (handleDeleteCurrentButton(deleteCurrentButton)) return;
      const editDeviceButton = event.target.closest("[data-asset-device-edit]");
      if (editDeviceButton && canUse("technologyTechnician")) openEditDevice(editDeviceButton.dataset.assetDeviceEdit);
      const deleteDeviceButton = event.target.closest("[data-asset-device-delete]");
      if (deleteDeviceButton && canUse("technologyTechnician")) deleteDevice(deleteDeviceButton.dataset.assetDeviceDelete);
    });
    let lastCommittedDropdownOption = null;
    function commitDropdownOption(option) {
      if (!option || option === lastCommittedDropdownOption) return;
      lastCommittedDropdownOption = option;
      if (option.matches("[data-searchable-select-option]")) {
        selectSearchableSelectOption(option);
        return;
      }
      selectFilterComboOption(option);
    }

    document.addEventListener("pointerdown", (event) => {
      const option = eventClosest(event, "[data-searchable-select-option]") || eventClosest(event, "[data-filter-combo-option]");
      if (!option) return;
      event.preventDefault();
      event.stopPropagation();
      commitDropdownOption(option);
    }, true);

    document.addEventListener("click", (event) => {
      const searchableOption = eventClosest(event, "[data-searchable-select-option]");
      if (searchableOption) {
        event.preventDefault();
        event.stopPropagation();
        if (!lastCommittedDropdownOption) commitDropdownOption(searchableOption);
        lastCommittedDropdownOption = null;
        deferForceCloseDropdownPanels("[data-searchable-select-options]");
        return;
      }
      const searchableToggle = eventClosest(event, "[data-searchable-select-toggle]");
      if (searchableToggle) {
        const wrapper = searchableToggle.closest("[data-searchable-select]");
        const select = searchableSelectNative(wrapper);
        const optionsPanel = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
        closeSearchableSelects(wrapper);
        closeFilterCombos();
        updateSearchableSelect(select, optionsPanel?.hidden !== false);
        wrapper?.querySelector("[data-searchable-select-input]")?.focus();
        return;
      }
      const comboOption = eventClosest(event, "[data-filter-combo-option]");
      if (comboOption) {
        event.preventDefault();
        event.stopPropagation();
        if (!lastCommittedDropdownOption) commitDropdownOption(comboOption);
        lastCommittedDropdownOption = null;
        deferForceCloseDropdownPanels("[data-filter-combo-options]");
        return;
      }
      const comboToggle = eventClosest(event, "[data-filter-combo-toggle]");
      if (comboToggle) {
        const combo = comboToggle.closest("[data-filter-combo]");
        const optionsPanel = dropdownPanelForOwner(combo, "[data-filter-combo-options]");
        closeFilterCombos(combo);
        updateFilterCombo(combo, optionsPanel?.hidden !== false, false);
        combo?.querySelector("[data-filter-combo-input]")?.focus();
        return;
      }
      if (event.target.matches("[data-filter-combo-input]")) {
        const combo = event.target.closest("[data-filter-combo]");
        closeFilterCombos(combo);
        closeSearchableSelects();
        updateFilterCombo(combo, true, false);
        return;
      }
      if (!eventClosest(event, "[data-searchable-select]") && !eventClosest(event, "[data-searchable-select-options]")) closeSearchableSelects();
      if (!eventClosest(event, "[data-filter-combo]") && !eventClosest(event, "[data-filter-combo-options]")) closeFilterCombos();
    });
    document.addEventListener("input", (event) => {
      if (event.target.matches("[data-network-modal-field]")) {
        syncNetworkModalFields(event.target.closest("#modal-body") || modalBody);
      }
      if (event.target.matches("[data-searchable-select-input]")) {
        const wrapper = event.target.closest("[data-searchable-select]");
        const select = searchableSelectNative(wrapper);
        closeSearchableSelects(wrapper);
        closeFilterCombos();
        updateSearchableSelect(select, true);
        return;
      }
      if (!event.target.matches("[data-filter-combo-input]")) return;
      const combo = event.target.closest("[data-filter-combo]");
      closeFilterCombos(combo);
      closeSearchableSelects();
      updateFilterCombo(combo, true, true);
      if (event.target.id === "assign-ip-asset") refreshAssignIpDeviceOptions();
    });
    document.addEventListener("change", (event) => {
      if (event.target.matches("[data-network-modal-field]")) {
        syncNetworkModalFields(event.target.closest("#modal-body") || modalBody);
      }
      const templateSiteToggle = event.target.closest("[data-template-site-toggle]");
      if (templateSiteToggle) {
        updateTemplateSiteDeployment(
          templateSiteToggle.dataset.templateSiteKind,
          templateSiteToggle.dataset.templateId,
          templateSiteToggle.value,
          templateSiteToggle.checked
        );
        return;
      }
      if (!event.target.matches("[data-filter-combo-value]")) return;
      const combo = event.target.closest("[data-filter-combo]");
      if (combo?.querySelector("#assign-ip-asset")) refreshAssignIpDeviceOptions();
    });
    document.addEventListener("focusin", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const insideSearchableSelect = target.closest("[data-searchable-select]")
        || target.closest("[data-searchable-select-options]");
      const insideFilterCombo = target.closest("[data-filter-combo]")
        || target.closest("[data-filter-combo-options]");
      if (!insideSearchableSelect) closeSearchableSelects();
      if (!insideFilterCombo) closeFilterCombos();
      ["asset", "ipam", "device", "manage-network"].forEach((filterKey) => {
        const filter = document.getElementById(`${filterKey}-tenancy-filter`);
        const menu = dropdownPanelForOwner(filter, ".multi-filter-menu");
        const clickedInsideFilter = filter?.contains(target) || menu?.contains(target);
        if (filter && !clickedInsideFilter) setTenancyFilterOpen(filterKey, false);
      });
      if (event.target.matches("[data-searchable-select-input]")) {
        const wrapper = event.target.closest("[data-searchable-select]");
        const select = searchableSelectNative(wrapper);
        closeSearchableSelects(wrapper);
        closeFilterCombos();
        updateSearchableSelect(select, true);
        return;
      }
      if (!event.target.matches("[data-filter-combo-input]")) return;
      const combo = event.target.closest("[data-filter-combo]");
      closeFilterCombos(combo);
      closeSearchableSelects();
      updateFilterCombo(combo, true, false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.target.matches("[data-searchable-select-input]")) {
        const wrapper = event.target.closest("[data-searchable-select]");
        if (event.key === "Tab") {
          closeSearchableSelect(wrapper);
          deferForceCloseDropdownPanels("[data-searchable-select-options]");
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(event.key)) {
          if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) {
            const select = searchableSelectNative(wrapper);
            window.setTimeout(() => updateSearchableSelect(select, true), 0);
          }
          return;
        }
        if (event.key === "Escape") {
          closeSearchableSelect(wrapper);
          return;
        }
        if (event.key === "Enter") {
          const optionsPanel = dropdownPanelForOwner(wrapper, "[data-searchable-select-options]");
          const active = optionsPanel?.querySelector("[data-searchable-select-option].active:not([hidden])");
          const firstVisible = optionsPanel?.querySelector("[data-searchable-select-option]:not([hidden]):not(:disabled)");
          const target = active || firstVisible;
          if (target) {
            event.preventDefault();
            selectSearchableSelectOption(target, { refocus: true });
          }
          return;
        }
        event.preventDefault();
        moveSearchableSelectSelection(event.target, event.key === "ArrowDown" ? 1 : -1);
        return;
      }
      if (!event.target.matches("[data-filter-combo-input]")) return;
      const combo = event.target.closest("[data-filter-combo]");
      if (event.key === "Tab") {
        closeFilterCombo(combo);
        deferForceCloseDropdownPanels("[data-filter-combo-options]");
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(event.key)) return;
      if (event.key === "Escape") {
        closeFilterCombo(combo);
        return;
      }
      if (event.key === "Enter") {
        const optionsPanel = dropdownPanelForOwner(combo, "[data-filter-combo-options]");
        const active = optionsPanel?.querySelector("[data-filter-combo-option].active:not([hidden])");
        if (active) {
          event.preventDefault();
          selectFilterComboOption(active, { refocus: true });
        }
        return;
      }
      event.preventDefault();
      moveFilterComboSelection(event.target, event.key === "ArrowDown" ? 1 : -1);
    });
    document.addEventListener("keyup", (event) => {
      if (!event.target.matches("[data-searchable-select-input]")) return;
      if (["ArrowDown", "ArrowUp", "Enter", "Escape", "Tab", "Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      const wrapper = event.target.closest("[data-searchable-select]");
      const select = searchableSelectNative(wrapper);
      updateSearchableSelect(select, true);
    });
    window.setInterval(() => {
      const input = document.activeElement;
      if (!input?.matches?.("[data-searchable-select-input]")) return;
      const wrapper = input.closest("[data-searchable-select]");
      const select = searchableSelectNative(wrapper);
      if (!select || select.disabled) return;
      if (input.dataset.searchableSelectLastValue === input.value) return;
      updateSearchableSelect(select, true);
    }, 150);
    if (typeof MutationObserver !== "undefined") {
      const searchableSelectObserver = new MutationObserver((mutations) => {
        const needsRefresh = mutations.some((mutation) => {
          if (mutation.type === "attributes") return mutation.target instanceof HTMLSelectElement;
          if (mutation.type !== "childList") return false;
          if (mutation.target instanceof HTMLSelectElement) return true;
          return [...mutation.addedNodes, ...mutation.removedNodes].some((node) => {
            if (!(node instanceof Element)) return false;
            return node.matches("select") || Boolean(node.querySelector("select"));
          });
        });
        if (needsRefresh) {
          queueSearchableSelectRefresh();
        }
      });
      searchableSelectObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled"]
      });
    }
    modalConfirm.addEventListener("click", async () => {
      if (await handleModalSubmit()) closeModal();
    });

    function updateNetwork(row) {
      selectedNetworkId = row.dataset.id;
      document.querySelectorAll("#ipam-table tbody tr").forEach((item) => item.classList.toggle("selected", item === row));
      allocationPageIndex = 0;
      selectedBulkAllocationIps.clear();
      lastBulkAllocationIp = "";
      pendingAllocationRangeSelection = null;
      document.getElementById("allocation-title").textContent = `Selected subnet: ${selectedSubnetLabel(row)}`;
      document.getElementById("allocation-empty").hidden = true;
      document.getElementById("allocation-content").hidden = false;
      renderAllocation(row);
      updateReturnTopButtons();
    }

    function clearNetworkSelection() {
      selectedNetworkId = "";
      document.querySelectorAll("#ipam-table tbody tr").forEach((row) => row.classList.remove("selected"));
      allocationPageIndex = 0;
      selectedBulkAllocationIps.clear();
      lastBulkAllocationIp = "";
      pendingAllocationRangeSelection = null;
      document.getElementById("allocation-title").textContent = "No subnet selected";
      document.getElementById("allocation-empty").hidden = false;
      document.getElementById("allocation-content").hidden = true;
      renderAllocation(null);
      updateReturnTopButtons();
    }

    function updateReturnTopButtons() {
      const activeViewId = document.querySelector(".view.active")?.id || "";
      const updateButton = (button, viewId, shouldShow) => {
        if (!button) return;
        button.hidden = !(activeViewId === viewId && shouldShow);
      };
      const ipamView = document.getElementById("view-ipam");
      const assetView = document.getElementById("view-assets");
      const deviceView = document.getElementById("view-devices");
      const allocationContent = document.getElementById("allocation-content");
      const hasAllocation = allocationContent && !allocationContent.hidden;
      const isBelowVisualizer = allocationGrid?.getBoundingClientRect().bottom < 72;
      updateButton(ipamReturnTop, "view-ipam", Boolean(ipamView && hasAllocation && isBelowVisualizer));
      updateButton(assetReturnTop, "view-assets", Boolean(assetView && assetView.getBoundingClientRect().top < -180));
      updateButton(deviceReturnTop, "view-devices", Boolean(deviceView && deviceView.getBoundingClientRect().top < -180));
    }

    function bindReturnTopButton(button, viewId) {
      button?.addEventListener("click", () => {
        document.getElementById(viewId)?.scrollIntoView({ block: "start", behavior: "smooth" });
        window.setTimeout(updateReturnTopButtons, 320);
      });
    }

    bindReturnTopButton(ipamReturnTop, "view-ipam");
    bindReturnTopButton(assetReturnTop, "view-assets");
    bindReturnTopButton(deviceReturnTop, "view-devices");
    window.addEventListener("scroll", updateReturnTopButtons, { passive: true });
    window.addEventListener("resize", updateReturnTopButtons);

    allocationGrid.addEventListener("click", (event) => {
      const cell = event.target.closest(".ip-cell");
      if (!cell) return;
      const row = selectedNetworkRow();
      if (!row) return;
      if (selectedBulkAllocationIps.size) return;
      if (!cell.classList.contains("unavailable") && canUse("technologyTechnician")) {
        openModal("assign-range", cell.dataset.ip);
        return;
      }
      openAllocationDetails(row, cell.dataset.ip);
    });

    allocationList.addEventListener("click", (event) => {
      const checkbox = event.target.closest("[data-bulk-allocation-ip]");
      if (checkbox) {
        pendingAllocationRangeSelection = event.shiftKey && lastBulkAllocationIp
          ? { anchor: lastBulkAllocationIp, target: checkbox.dataset.bulkAllocationIp, checked: checkbox.checked }
          : null;
        return;
      }
      const row = event.target.closest("tr.assignable");
      if (!row) return;
      const networkRow = selectedNetworkRow();
      if (!networkRow) return;
      if (selectedBulkAllocationIps.size) return;
      if (canUse("technologyTechnician")) {
        openModal("assign-range", row.dataset.ip);
        return;
      }
      openAllocationDetails(networkRow, row.dataset.ip);
    });

    allocationList.addEventListener("change", (event) => {
      const checkbox = event.target.closest("[data-bulk-allocation-ip]");
      if (!checkbox) return;
      const ip = checkbox.dataset.bulkAllocationIp;
      if (pendingAllocationRangeSelection?.target === ip) {
        const rangeIps = allocationIpsBetween(pendingAllocationRangeSelection.anchor, ip);
        rangeIps.forEach((rangeIp) => pendingAllocationRangeSelection.checked
          ? selectedBulkAllocationIps.add(rangeIp)
          : selectedBulkAllocationIps.delete(rangeIp));
        pendingAllocationRangeSelection = null;
        lastBulkAllocationIp = ip;
        renderAllocation();
        return;
      }
      pendingAllocationRangeSelection = null;
      if (checkbox.checked) selectedBulkAllocationIps.add(ip);
      else selectedBulkAllocationIps.delete(ip);
      lastBulkAllocationIp = ip;
      checkbox.closest("tr")?.classList.toggle("selected-allocation", checkbox.checked);
      renderAllocationBulkActions();
    });

    document.getElementById("allocation-select-all")?.addEventListener("change", (event) => {
      const row = selectedNetworkRow();
      const ips = currentAllocationPageIps(row);
      ips.forEach((ip) => event.target.checked ? selectedBulkAllocationIps.add(ip) : selectedBulkAllocationIps.delete(ip));
      lastBulkAllocationIp = "";
      pendingAllocationRangeSelection = null;
      renderAllocation(row);
    });

    document.getElementById("allocation-bulk-edit")?.addEventListener("click", openBulkEditAllocations);
    document.getElementById("allocation-bulk-unassign")?.addEventListener("click", openBulkUnassignAllocations);
    document.getElementById("allocation-clear-selected")?.addEventListener("click", () => {
      selectedBulkAllocationIps.clear();
      lastBulkAllocationIp = "";
      pendingAllocationRangeSelection = null;
      renderAllocation();
    });

    allocationPrevPage.addEventListener("click", () => {
      if (allocationPageIndex > 0) {
        allocationPageIndex -= 1;
        renderAllocation();
      }
    });

    allocationNextPage.addEventListener("click", () => {
      const row = selectedNetworkRow();
      if (row && allocationPageIndex < pageCountFor(row) - 1) {
        allocationPageIndex += 1;
        renderAllocation(row);
      }
    });

    const ipamFilters = document.querySelectorAll("[data-filter]");

    document.getElementById("ipam-table").addEventListener("click", (event) => {
      const row = event.target.closest("tbody tr");
      if (!row) return;
      if (event.target.closest("[data-details]")) {
        openNetworkDetails(row);
        return;
      }
      updateNetwork(row);
    });

    document.getElementById("ipam-table").addEventListener("keydown", (event) => {
      const row = event.target.closest("tbody tr");
      if (row && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        updateNetwork(row);
      }
    });

    function assetMatchesIpamQuery(asset, query = "") {
      const value = String(query || "").trim().toLowerCase();
      if (!value) return true;
      if (!asset) return false;
      return [asset.id, asset.name, asset.type, asset.model]
        .filter(Boolean)
        .some((candidate) => String(candidate).toLowerCase().includes(value));
    }

    function networkHasAsset(networkId, assetQuery) {
      const query = String(assetQuery || "").trim().toLowerCase();
      if (!query) return true;
      return appState.assets.some((asset) => assetMatchesIpamQuery(asset, query) && asset.networkId === networkId)
        || appState.devices.some((device) => assetMatchesIpamQuery(findAsset(device.assetId), query) && deviceUsesNetwork(device, networkId));
    }

    function networkHasDeviceType(networkId, deviceType) {
      if (!deviceType) return true;
      return appState.devices.some((device) => {
        return deviceUsesNetwork(device, networkId)
          && deviceMatchesIpamAllocationFilter(device, { assetId: "", deviceType });
      });
    }

    function currentIpamFilterValues() {
      const values = {};
      ipamFilters.forEach((filter) => {
        const combo = filter.closest("[data-filter-combo]");
        const comboInputValue = combo?.querySelector("[data-filter-combo-input]")?.value || "";
        values[filter.dataset.filter] = String(filter.value || comboInputValue || "").toLowerCase();
      });
      values.tenants = selectedIpamTenantFilters().map((tenant) => tenant.toLowerCase());
      return values;
    }

    function rowMatchesIpamFilters(row, values = currentIpamFilterValues()) {
      const networkIp = exactIpv4FromFilter(values.network);
      const matchesVlan = !values.vlan || row.dataset.vlan.toLowerCase().includes(values.vlan);
      const matchesNetwork = !values.network
        || (networkIp ? ipInSubnet(networkIp, row) : row.dataset.network.toLowerCase().includes(values.network.replace("*", "")));
      const matchesSubnet = subnetFilterMatches(values.subnet, row.dataset.subnet);
      const matchesVlanName = !values.vlanName || row.dataset.vlanName.toLowerCase().includes(values.vlanName);
      const matchesTenant = !values.tenants?.length || values.tenants.includes(row.dataset.tenant.toLowerCase());
      const matchesAsset = networkHasAsset(row.dataset.id, values.asset);
      const matchesDevice = networkHasDeviceType(row.dataset.id, values.device);
      return matchesSelectedSite(row) && matchesVlan && matchesNetwork && matchesSubnet && matchesVlanName && matchesTenant && matchesAsset && matchesDevice;
    }

    function filterIpam() {
      const values = currentIpamFilterValues();
      const exactNetworkIp = exactIpv4FromFilter(values.network);
      let visibleCount = 0;
      let firstMatchingRow = null;
      document.querySelectorAll("#ipam-table tbody tr").forEach((row) => {
        const isMatch = rowMatchesIpamFilters(row, values);
        if (isMatch && visibleCount < 5) {
          if (!firstMatchingRow) firstMatchingRow = row;
          row.hidden = false;
          visibleCount += 1;
        } else {
          row.hidden = true;
        }
      });
      const selectedRow = document.querySelector("#ipam-table tbody tr.selected");
      if (exactNetworkIp && firstMatchingRow) {
        if (selectedRow !== firstMatchingRow) {
          allocationPageIndex = 0;
          updateNetwork(firstMatchingRow);
        } else {
          renderAllocation(selectedRow);
        }
        return;
      }
      if (selectedRow && selectedRow.hidden) {
        clearNetworkSelection();
      } else if (selectedRow) {
        renderAllocation(selectedRow);
      }
    }

    function focusNetwork(networkId, showDetails = false) {
      const network = findNetwork(networkId);
      if (!network) return;
      if (!siteIsAllowed(network.site)) return;
      showView("ipam");
      if (roleHasAllSites() && globalSiteFilter.value && globalSiteFilter.value !== network.site) {
        globalSiteFilter.value = network.site;
      }
      clearIpamFilterControls();
      renderNetworkRows();
      refreshFilterOptions();
      filterIpam();
      const row = Array.from(document.querySelectorAll("#ipam-table tbody tr")).find((item) => item.dataset.id === networkId);
      if (!row) return;
      updateNetwork(row);
      row.scrollIntoView({ block: "center", behavior: "smooth" });
      if (showDetails) openNetworkDetails(row);
    }

    function openViolationTarget(type, id) {
      if (type === "Asset") {
        const asset = findAsset(id);
        if (!asset) return;
        selectedAssetId = id;
        if (canUse("technologyTechnician")) openEditAsset(id);
        else openAssetDevices(id);
        return;
      }

      if (type === "Device") {
        const device = appState.devices.find((item) => item.id === id);
        if (!device) return;
        if (canUse("technologyTechnician")) openEditDevice(id);
        return;
      }

      if (type === "Network") {
        const network = findNetwork(id);
        if (!network) return;
        if (canUse("technologySpecialist")) {
          openEditNetwork(id);
        } else {
          openNetworkDetails(networkDetailsRowFromRecord(network));
        }
      }
    }

    function handleViolationActivation(event) {
      const row = event.target.closest("[data-violation-type]");
      if (!row) return;
      if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      openViolationTarget(row.dataset.violationType, row.dataset.violationId);
    }

    function clearIpamFilterControls() {
      ipamFilters.forEach((filter) => filter.value = "");
      document.querySelectorAll("#ipam-asset-search, #ipam-device-search").forEach((input) => {
        input.value = "";
        const valueInput = input.closest("[data-filter-combo]")?.querySelector("[data-filter-combo-value]");
        if (valueInput) valueInput.value = "";
        syncFilterComboDisplay(input.closest("[data-filter-combo]"));
      });
      clearTenancyFilters("ipam");
    }

    function queueIpamComboFilter() {
      window.setTimeout(filterIpam, 0);
    }

    ipamFilters.forEach((filter) => {
      filter.addEventListener("input", filterIpam);
      filter.addEventListener("change", filterIpam);
    });
    document.querySelectorAll("#ipam-asset-search, #ipam-device-search").forEach((filter) => {
      filter.addEventListener("input", queueIpamComboFilter);
      filter.addEventListener("change", queueIpamComboFilter);
    });
    document.getElementById("clear-ipam-filters").addEventListener("click", () => {
      clearIpamFilterControls();
      filterIpam();
    });

    document.getElementById("home-ip-violations-body").addEventListener("click", handleViolationActivation);
    document.getElementById("home-ip-violations-body").addEventListener("keydown", handleViolationActivation);

    function filterAssets() {
      renderAssets();
    }

    function clearFilterComboInput(inputId) {
      const input = document.getElementById(inputId);
      const combo = input?.closest("[data-filter-combo]");
      const valueInput = combo?.querySelector("[data-filter-combo-value]");
      if (valueInput) valueInput.value = "";
      if (input) input.value = "";
      syncFilterComboDisplay(combo);
    }

    function clearAssetFilters() {
      const assetName = document.getElementById("asset-name");
      const assetType = document.getElementById("asset-type");
      const assetStatus = document.getElementById("asset-status");
      if (assetName) assetName.value = "";
      if (assetType) assetType.value = "";
      if (assetStatus) assetStatus.value = "";
      assetDeviceSortDirection = "";
      clearTenancyFilters("asset");
      renderAssets();
    }

    function clearDeviceFilters() {
      const deviceName = document.getElementById("device-name");
      const deviceIp = document.getElementById("device-ip");
      const deviceType = document.getElementById("device-type");
      const deviceStatus = document.getElementById("device-status");
      if (deviceName) deviceName.value = "";
      if (deviceIp) deviceIp.value = "";
      if (deviceType) deviceType.value = "";
      if (deviceStatus) deviceStatus.value = "";
      clearFilterComboInput("device-model-search");
      clearFilterComboInput("device-asset-search");
      clearFilterComboInput("device-imsi-search");
      clearTenancyFilters("device");
      renderDevices();
    }

    globalSiteFilter.addEventListener("change", () => {
      syncGlobalSiteFilterForRole();
      renderAll();
    });

    updateNetworkInventoryTitle();

    function selectAsset(row) {
      selectedAssetId = row.dataset.assetId;
      if (canUse("technologyTechnician")) {
        openEditAsset(selectedAssetId);
        return;
      }
      openAssetDevices(selectedAssetId);
    }

    document.getElementById("asset-table-body").addEventListener("click", (event) => {
      const checkbox = event.target.closest("[data-bulk-asset-id]");
      if (checkbox) {
        const id = checkbox.dataset.bulkAssetId;
        if (event.shiftKey && lastBulkAssetId) {
          const rangeIds = bulkIdsBetween("[data-bulk-asset-id]", "bulkAssetId", lastBulkAssetId, id);
          rangeIds.forEach((rangeId) => checkbox.checked ? selectedBulkAssetIds.add(rangeId) : selectedBulkAssetIds.delete(rangeId));
          lastBulkAssetId = id;
          renderAssets();
          return;
        }
        if (checkbox.checked) selectedBulkAssetIds.add(id);
        else selectedBulkAssetIds.delete(id);
        lastBulkAssetId = id;
        renderBulkActions();
        return;
      }
      if (selectedBulkAssetIds.size) return;
      const row = event.target.closest(".js-asset-row");
      if (row) selectAsset(row);
    });

    document.getElementById("asset-table-body").addEventListener("keydown", (event) => {
      const row = event.target.closest(".js-asset-row");
      if (row && (event.key === "Enter" || event.key === " ")) {
        if (selectedBulkAssetIds.size) return;
        event.preventDefault();
        selectAsset(row);
      }
    });

    document.querySelectorAll("#asset-name, #asset-type, #asset-status").forEach((control) => {
      control.addEventListener("input", renderAssets);
      control.addEventListener("change", renderAssets);
    });
    document.getElementById("asset-device-sort")?.addEventListener("click", () => {
      assetDeviceSortDirection = assetDeviceSortDirection === "desc" ? "asc" : "desc";
      renderAssets();
    });
    document.getElementById("clear-asset-filters")?.addEventListener("click", clearAssetFilters);

    function setTenancyFilterOpen(filterKey, open) {
      const toggle = document.getElementById(`${filterKey}-tenancy-toggle`);
      const menu = document.getElementById(`${filterKey}-tenancy-options`);
      if (!toggle || !menu) return;
      setDropdownPanelOpen(document.getElementById(`${filterKey}-tenancy-filter`), menu, open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    }

    function renderForTenancyFilter(filterKey) {
      if (filterKey === "ipam") return filterIpam();
      if (filterKey === "device") return renderDevices();
      if (filterKey === "manage-network") return filterManagedTable("manage-networks");
      return renderAssets();
    }

    ["asset", "ipam", "device", "manage-network"].forEach((filterKey) => {
      document.getElementById(`${filterKey}-tenancy-toggle`)?.addEventListener("click", () => {
        const menu = document.getElementById(`${filterKey}-tenancy-options`);
        setTenancyFilterOpen(filterKey, Boolean(menu?.hidden));
      });

      document.getElementById(`${filterKey}-tenancy-options`)?.addEventListener("change", (event) => {
        if (!event.target.closest(`[data-${filterKey}-tenant-filter]`)) return;
        updateTenancyFilterLabel(filterKey);
        renderForTenancyFilter(filterKey);
      });

      document.getElementById(`${filterKey}-tenancy-filter`)?.addEventListener("keydown", (event) => {
        if (event.key === "Escape") setTenancyFilterOpen(filterKey, false);
      });
    });

    document.addEventListener("click", (event) => {
      ["asset", "ipam", "device", "manage-network"].forEach((filterKey) => {
        const filter = document.getElementById(`${filterKey}-tenancy-filter`);
        const menu = dropdownPanelForOwner(filter, ".multi-filter-menu");
        const clickedInsideFilter = filter?.contains(event.target) || menu?.contains(event.target);
        if (filter && !clickedInsideFilter) setTenancyFilterOpen(filterKey, false);
      });
    });

    document.querySelectorAll("#device-name, #device-ip, #device-type, #device-model, #device-asset, #device-status").forEach((control) => {
      control.addEventListener("input", renderDevices);
      control.addEventListener("change", renderDevices);
    });
    document.getElementById("device-model-search")?.addEventListener("input", () => window.setTimeout(renderDevices, 0));
    document.getElementById("device-model-search")?.addEventListener("change", () => window.setTimeout(renderDevices, 0));
    document.getElementById("device-asset-search")?.addEventListener("input", () => window.setTimeout(renderDevices, 0));
    document.getElementById("device-asset-search")?.addEventListener("change", () => window.setTimeout(renderDevices, 0));
    document.getElementById("device-imsi-search")?.addEventListener("input", () => window.setTimeout(renderDevices, 0));
    document.getElementById("device-imsi-search")?.addEventListener("change", () => window.setTimeout(renderDevices, 0));
    document.getElementById("clear-device-filters")?.addEventListener("click", clearDeviceFilters);

    document.getElementById("device-table-body").addEventListener("click", (event) => {
      const checkbox = event.target.closest("[data-bulk-device-id]");
      if (checkbox) {
        const id = checkbox.dataset.bulkDeviceId;
        if (event.shiftKey && lastBulkDeviceId) {
          const rangeIds = bulkIdsBetween("[data-bulk-device-id]", "bulkDeviceId", lastBulkDeviceId, id);
          rangeIds.forEach((rangeId) => checkbox.checked ? selectedBulkDeviceIds.add(rangeId) : selectedBulkDeviceIds.delete(rangeId));
          lastBulkDeviceId = id;
          renderDevices();
          return;
        }
        if (checkbox.checked) selectedBulkDeviceIds.add(id);
        else selectedBulkDeviceIds.delete(id);
        lastBulkDeviceId = id;
        renderBulkActions();
        return;
      }
      if (selectedBulkDeviceIds.size) return;
      const row = event.target.closest("[data-device-id]");
      if (row && canUse("technologyTechnician")) openEditDevice(row.dataset.deviceId);
    });

    document.getElementById("device-table-body").addEventListener("keydown", (event) => {
      if (!["Enter", " "].includes(event.key)) return;
      const row = event.target.closest("[data-device-id]");
      if (!row || !canUse("technologyTechnician")) return;
      if (selectedBulkDeviceIds.size) return;
      event.preventDefault();
      openEditDevice(row.dataset.deviceId);
    });

    document.getElementById("asset-select-all")?.addEventListener("change", (event) => {
      if (!canUse("technologySuperAdmin")) return;
      const ids = [...document.querySelectorAll("[data-bulk-asset-id]")].map((item) => item.dataset.bulkAssetId);
      ids.forEach((id) => event.target.checked ? selectedBulkAssetIds.add(id) : selectedBulkAssetIds.delete(id));
      lastBulkAssetId = "";
      renderAssets();
    });

    document.getElementById("device-select-all")?.addEventListener("change", (event) => {
      if (!canUse("technologySuperAdmin")) return;
      const ids = [...document.querySelectorAll("[data-bulk-device-id]")].map((item) => item.dataset.bulkDeviceId);
      ids.forEach((id) => event.target.checked ? selectedBulkDeviceIds.add(id) : selectedBulkDeviceIds.delete(id));
      lastBulkDeviceId = "";
      renderDevices();
    });

    document.getElementById("manage-networks-body")?.addEventListener("click", (event) => {
      const checkbox = event.target.closest("[data-bulk-network-id]");
      if (!checkbox || !canUse("technologySuperAdmin")) return;
      if (checkbox.checked) selectedBulkNetworkIds.add(checkbox.dataset.bulkNetworkId);
      else selectedBulkNetworkIds.delete(checkbox.dataset.bulkNetworkId);
      renderBulkActions();
    });

    document.getElementById("manage-vrfs-body")?.addEventListener("click", (event) => {
      const checkbox = event.target.closest("[data-bulk-vrf-id]");
      if (!checkbox || !canUse("technologySuperAdmin")) return;
      if (checkbox.checked) selectedBulkVrfIds.add(checkbox.dataset.bulkVrfId);
      else selectedBulkVrfIds.delete(checkbox.dataset.bulkVrfId);
      renderBulkActions();
    });

    document.getElementById("network-select-all")?.addEventListener("change", (event) => {
      if (!canUse("technologySuperAdmin")) return;
      const ids = [...document.querySelectorAll("#manage-networks-body tr")]
        .filter((row) => !row.hidden)
        .map((row) => row.querySelector("[data-bulk-network-id]")?.dataset.bulkNetworkId)
        .filter(Boolean);
      ids.forEach((id) => event.target.checked ? selectedBulkNetworkIds.add(id) : selectedBulkNetworkIds.delete(id));
      renderManageNetworks();
      filterManagedTable("manage-networks");
    });

    document.getElementById("vrf-select-all")?.addEventListener("change", (event) => {
      if (!canUse("technologySuperAdmin")) return;
      const ids = [...document.querySelectorAll("#manage-vrfs-body tr")]
        .filter((row) => !row.hidden)
        .map((row) => row.querySelector("[data-bulk-vrf-id]")?.dataset.bulkVrfId)
        .filter(Boolean);
      ids.forEach((id) => event.target.checked ? selectedBulkVrfIds.add(id) : selectedBulkVrfIds.delete(id));
      renderVrfs();
      filterManagedTable("manage-vrfs");
    });

    function clearBulkSelection(kind) {
      if (kind === "assets") {
        selectedBulkAssetIds.clear();
        renderAssets();
      }
      if (kind === "devices") {
        selectedBulkDeviceIds.clear();
        renderDevices();
      }
      if (kind === "networks") {
        selectedBulkNetworkIds.clear();
        renderManageNetworks();
        filterManagedTable("manage-networks");
      }
      if (kind === "vrfs") {
        selectedBulkVrfIds.clear();
        renderVrfs();
        filterManagedTable("manage-vrfs");
      }
      renderBulkActions();
    }

    function bulkDeleteAssets() {
      if (!selectedBulkAssetIds.size || !canUse("technologySuperAdmin")) return;
      const assets = appState.assets.filter((asset) => selectedBulkAssetIds.has(asset.id));
      confirmDelete(`Delete ${assets.length} selected asset${assets.length === 1 ? "" : "s"} and release their IP allocations?`, () => {
        const assetIds = new Set(assets.map((asset) => asset.id));
        appState.devices = appState.devices.filter((device) => !assetIds.has(device.assetId));
        appState.assets = appState.assets.filter((asset) => !assetIds.has(asset.id));
        selectedBulkAssetIds.clear();
        commitState("Asset", `Deleted ${assets.length} asset${assets.length === 1 ? "" : "s"}`, assets[0]?.site || "All Sites");
      });
    }

    function bulkApplyAssetSite() {
      if (!selectedBulkAssetIds.size || !canUse("technologySuperAdmin")) return;
      const site = document.getElementById("asset-bulk-site")?.value || "";
      if (!site) return;
      appState.assets.forEach((asset) => {
        if (!selectedBulkAssetIds.has(asset.id)) return;
        asset.site = site;
        appState.devices.filter((device) => device.assetId === asset.id).forEach((device) => {
          device.site = site;
        });
      });
      selectedBulkAssetIds.clear();
      commitState("Asset", `Updated selected assets to ${site}`, site);
    }

    function bulkDeleteDevices() {
      if (!selectedBulkDeviceIds.size || !canUse("technologySuperAdmin")) return;
      const devices = appState.devices.filter((device) => selectedBulkDeviceIds.has(device.id));
      confirmDelete(`Delete ${devices.length} selected device${devices.length === 1 ? "" : "s"} and release their IP allocations?`, () => {
        appState.devices = appState.devices.filter((device) => !selectedBulkDeviceIds.has(device.id));
        selectedBulkDeviceIds.clear();
        commitState("Device", `Deleted ${devices.length} device${devices.length === 1 ? "" : "s"}`, devices[0]?.site || "All Sites");
      });
    }

    function bulkApplyDeviceValues() {
      if (!selectedBulkDeviceIds.size || !canUse("technologySuperAdmin")) return;
      const assetValue = document.getElementById("device-bulk-asset")?.value || "";
      const site = document.getElementById("device-bulk-site")?.value || "";
      const clearIp = document.getElementById("device-bulk-clear-ip")?.checked || false;
      appState.devices.forEach((device) => {
        if (!selectedBulkDeviceIds.has(device.id)) return;
        if (assetValue === "__unassigned") {
          device.assetId = "";
          device.orphan = true;
        } else if (assetValue) {
          const asset = findAsset(assetValue);
          device.assetId = assetValue;
          device.orphan = false;
          if (asset) device.site = asset.site;
        }
        if (site) device.site = site;
        if (clearIp) {
          device.ip = "";
          device.networkId = "";
          device.vlan = "";
        }
      });
      selectedBulkDeviceIds.clear();
      commitState("Device", "Updated selected devices", site || "All Sites");
    }

    function openBulkEditAssets() {
      if (!selectedBulkAssetIds.size || !canUse("technologySuperAdmin")) return;
      if (selectedBulkAssetIds.size === 1) {
        openEditAsset([...selectedBulkAssetIds][0]);
        return;
      }
      activeModalKind = "bulk-edit-assets";
      activeEditId = "";
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Edit ${selectedBulkAssetIds.size} selected assets`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Asset name</label><input data-field="name" placeholder="Leave Asset name"></div>
          <div class="field"><label>Site</label><select data-field="site"><option value="">Leave Site</option>${siteOptionsHtml()}</select></div>
        </div>
        <div class="field"><label>Asset type</label><select data-field="type"><option value="">Leave Asset type</option>${optionHtml(bulkAssetTypeOptions())}</select></div>
        <div class="form-note">Super Admin only: entering an Asset name amalgamates the selected assets into one asset and moves all selected devices into that asset.</div>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function applyBulkAssetAmalgamation(assets, targetName, { site = "", type = "" } = {}) {
      const selectedIds = new Set(assets.map((asset) => asset.id));
      const normalisedName = targetName.trim().toLowerCase();
      const selectedTarget = assets.find((asset) => asset.name.trim().toLowerCase() === normalisedName);
      const existingTarget = selectedTarget || appState.assets.find((asset) => asset.name.trim().toLowerCase() === normalisedName);
      const target = existingTarget || assets[0];
      const sourceAssets = assets.filter((asset) => asset.id !== target.id);
      const sourceIds = new Set(sourceAssets.map((asset) => asset.id));
      const mergedTenancies = new Set([...(target.tenancies || [])]);
      assets.forEach((asset) => (asset.tenancies || []).forEach((tenant) => mergedTenancies.add(tenant)));

      target.name = targetName;
      if (site) target.site = site;
      if (type) {
        target.type = type;
        target.model = "";
        target.templateId = "";
      }
      if (!target.networkId) target.networkId = assets.find((asset) => asset.networkId)?.networkId || "";
      target.tenancies = [...mergedTenancies].sort((first, second) => first.localeCompare(second));
      target.status = target.status || "Active";

      appState.devices.forEach((device) => {
        if (!selectedIds.has(device.assetId)) return;
        device.assetId = target.id;
        device.orphan = false;
        if (site) device.site = site;
      });

      appState.assets = appState.assets.filter((asset) => !sourceIds.has(asset.id));
      selectedAssetId = target.id;
      return target;
    }

    function bulkEditAssetsFromModal() {
      if (!selectedBulkAssetIds.size || !canUse("technologySuperAdmin")) return false;
      const name = fieldValue("name");
      const site = fieldValue("site");
      const type = fieldValue("type");
      if (!name && !site && !type) {
        setFormError("Choose an asset name, site, or asset type to apply, or cancel.");
        return false;
      }
      const assets = appState.assets.filter((asset) => selectedBulkAssetIds.has(asset.id));
      if (!assets.length) {
        setFormError("No selected assets are available to update.");
        return false;
      }
      if (name) {
        const selectedDeviceCount = appState.devices.filter((device) => selectedBulkAssetIds.has(device.assetId)).length;
        const selectedName = name.trim().toLowerCase();
        const target = assets.find((asset) => asset.name.trim().toLowerCase() === selectedName)
          || appState.assets.find((asset) => asset.name.trim().toLowerCase() === selectedName);
        const targetText = target && !selectedBulkAssetIds.has(target.id) ? `existing asset "${target.name}"` : `"${name}"`;
        const confirmed = confirm(`Amalgamate ${assets.length} selected assets into ${targetText}?\n\nThis will move ${selectedDeviceCount} linked device${selectedDeviceCount === 1 ? "" : "s"} into "${name}" and remove the duplicate selected asset records.\n\nOK to continue?`);
        if (!confirmed) return false;
      }
      if (name) {
        const target = applyBulkAssetAmalgamation(assets, name, { site, type });
        selectedBulkAssetIds.clear();
        const changes = [`amalgamated into ${target.name}`, site ? `site ${site}` : "", type ? `type ${type}` : ""].filter(Boolean).join(" / ");
        return commitState("Asset", `Updated ${assets.length} selected assets: ${changes}`, site || target.site || "All Sites");
      }
      assets.forEach((asset) => {
        if (site) {
          asset.site = site;
          appState.devices.filter((device) => device.assetId === asset.id).forEach((device) => {
            device.site = site;
          });
        }
        if (type) {
          asset.type = type;
          asset.model = "";
          asset.templateId = "";
        }
      });
      selectedBulkAssetIds.clear();
      const changes = [site ? site : "", type ? type : ""].filter(Boolean).join(" / ");
      return commitState("Asset", `Updated ${assets.length} selected asset${assets.length === 1 ? "" : "s"} to ${changes}`, site || "All Sites");
    }

    function openBulkEditDevices() {
      if (!selectedBulkDeviceIds.size || !canUse("technologySuperAdmin")) return;
      if (selectedBulkDeviceIds.size === 1) {
        openEditDevice([...selectedBulkDeviceIds][0]);
        return;
      }
      activeModalKind = "bulk-edit-devices";
      activeEditId = "";
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Edit ${selectedBulkDeviceIds.size} selected devices`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>Device type</label><select data-field="equipment"><option value="">Leave Device type</option>${optionHtml(deviceTypeOptions())}</select></div>
          <div class="field"><label>Asset</label><select data-field="assetId"><option value="">Leave Asset</option><option value="__unassigned">Unassigned</option>${sortedByLabel(filterByAllowedSite(appState.assets)).map((asset) => `<option value="${escapeHtml(asset.id)}">${escapeHtml(asset.name)}</option>`).join("")}</select></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Site</label><select data-field="site"><option value="">Leave Site</option>${siteOptionsHtml()}</select></div>
        </div>
        <label class="toggle-field"><input type="checkbox" data-field="clearIp"> Deassign IP</label>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function bulkEditDevicesFromModal() {
      if (!selectedBulkDeviceIds.size || !canUse("technologySuperAdmin")) return false;
      const equipment = fieldValue("equipment");
      const assetValue = fieldValue("assetId");
      const site = fieldValue("site");
      const clearIp = Boolean(modalBody.querySelector('[data-field="clearIp"]')?.checked);
      if (!equipment && !assetValue && !site && !clearIp) {
        setFormError("Choose at least one value to apply, or cancel.");
        return false;
      }
      const devices = appState.devices.filter((device) => selectedBulkDeviceIds.has(device.id));
      devices.forEach((device) => {
        if (equipment) {
          const template = appState.deviceTemplates.find((item) => item.name === equipment);
          device.equipment = equipment;
          device.deviceTemplateId = template?.id || "";
          device.firmware = targetFirmwareForDevice({ model: device.model || "", equipment });
        }
        if (assetValue === "__unassigned") {
          device.assetId = "";
          device.orphan = true;
        } else if (assetValue) {
          const asset = findAsset(assetValue);
          device.assetId = assetValue;
          device.orphan = false;
          if (asset) device.site = asset.site;
        }
        if (site) device.site = site;
        if (clearIp) {
          device.ip = "";
          device.networkId = "";
          device.vlan = "";
        }
      });
      selectedBulkDeviceIds.clear();
      return commitState("Device", `Updated ${devices.length} selected device${devices.length === 1 ? "" : "s"}`, site || devices[0]?.site || "All Sites");
    }

    function selectedBulkNetworks() {
      return appState.networks.filter((network) => selectedBulkNetworkIds.has(network.id));
    }

    function selectedBulkVrfs() {
      return withVrfDefaults(appState).vrfs.filter((vrf) => selectedBulkVrfIds.has(vrf.id || vrfId(vrf.name)));
    }

    function openBulkEditNetworks() {
      if (!selectedBulkNetworkIds.size || !canUse("technologySuperAdmin")) return;
      activeModalKind = "bulk-edit-networks";
      activeEditId = "";
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Edit ${selectedBulkNetworkIds.size} selected networks`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>VLAN #</label><input value="Multiple selected" disabled></div>
          <div class="field"><label>Network address</label><input value="Cannot bulk edit" disabled></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Subnet</label><input value="Cannot bulk edit" disabled></div>
          <div class="field"><label>VLAN name</label><input value="Cannot bulk edit" disabled></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Site</label><select data-field="site"><option value="">Leave Site</option>${siteOptionsHtml()}</select></div>
          <div class="field"><label>Tenant</label><select data-field="tenant"><option value="">Leave Tenant</option>${tenantOptionsHtml()}</select></div>
        </div>
        <div class="field"><label>VRF name</label><select data-field="vrf"><option value="">Leave VRF</option>${vrfOptionsHtml()}</select></div>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function bulkEditNetworksFromModal() {
      if (!selectedBulkNetworkIds.size || !canUse("technologySuperAdmin")) return false;
      const site = fieldValue("site");
      const tenant = fieldValue("tenant");
      const vrf = fieldValue("vrf");
      if (!site && !tenant && !vrf) {
        setFormError("Choose at least one value to apply, or cancel.");
        return false;
      }
      const networks = selectedBulkNetworks();
      networks.forEach((network) => {
        if (site) network.site = site;
        if (tenant) network.tenant = tenant;
        if (vrf) {
          network.vrf = vrf;
          ensureVrfRecord(vrf, site || network.site);
        } else if (site && network.vrf) {
          const linkedVrf = appState.vrfs.find((item) => item.name === network.vrf);
          if (linkedVrf?.site && linkedVrf.site !== network.site) network.vrf = "";
        }
      });
      selectedBulkNetworkIds.clear();
      return commitState("Manage", `Updated ${networks.length} selected network${networks.length === 1 ? "" : "s"}`, site || networks[0]?.site || "All Sites");
    }

    function bulkDeleteNetworks() {
      if (!selectedBulkNetworkIds.size || !canUse("technologySuperAdmin")) return;
      const networks = selectedBulkNetworks();
      confirmDelete(`Delete ${networks.length} selected network${networks.length === 1 ? "" : "s"} and unassign linked device IPs?`, () => {
        const networkIds = new Set(networks.map((network) => network.id));
        appState.devices.forEach((device) => {
          if (!networkIds.has(device.networkId)) return;
          device.ip = "";
          device.networkId = "";
          device.vlan = "";
        });
        appState.assets.forEach((asset) => {
          if (!networkIds.has(asset.networkId)) return;
          asset.networkId = "";
          asset.status = "Partial";
        });
        appState.networks = appState.networks.filter((network) => !networkIds.has(network.id));
        if (networkIds.has(selectedNetworkId)) selectedNetworkId = appState.networks[0]?.id || "";
        selectedBulkNetworkIds.clear();
        commitState("Manage", `Deleted ${networks.length} selected network${networks.length === 1 ? "" : "s"}`, networks[0]?.site || "All Sites");
      });
    }

    function openBulkEditVrfs() {
      if (!selectedBulkVrfIds.size || !canUse("technologySuperAdmin")) return;
      activeModalKind = "bulk-edit-vrfs";
      activeEditId = "";
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Edit ${selectedBulkVrfIds.size} selected VRFs`;
      modalBody.innerHTML = `
        <div class="two-col">
          <div class="field"><label>VRF name</label><input value="Multiple selected" disabled></div>
          <div class="field"><label>Site</label><select data-field="site"><option value="">Leave Site</option>${siteOptionsHtml()}</select></div>
        </div>
        <div class="field"><label>Description</label><textarea disabled>Cannot bulk edit</textarea></div>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "SAVE";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function bulkEditVrfsFromModal() {
      if (!selectedBulkVrfIds.size || !canUse("technologySuperAdmin")) return false;
      const site = fieldValue("site");
      if (!site) {
        setFormError("Choose a site to apply, or cancel.");
        return false;
      }
      const vrfs = selectedBulkVrfs();
      const names = new Set(vrfs.map((vrf) => vrf.name));
      vrfs.forEach((selectedVrf) => {
        let vrf = appState.vrfs.find((item) => item.name === selectedVrf.name);
        if (!vrf) {
          vrf = { id: selectedVrf.id || vrfId(selectedVrf.name), name: selectedVrf.name, site: selectedVrf.site || "", description: selectedVrf.description || "Derived from existing network records." };
          appState.vrfs.push(vrf);
        }
        if (vrf.site !== site) {
          appState.networks.forEach((network) => {
            if (network.vrf === vrf.name) network.vrf = "";
          });
        }
        vrf.site = site;
      });
      selectedBulkVrfIds.clear();
      return commitState("Manage", `Updated ${vrfs.length} selected VRF${vrfs.length === 1 ? "" : "s"}`, site);
    }

    function bulkDeleteVrfs() {
      if (!selectedBulkVrfIds.size || !canUse("technologySuperAdmin")) return;
      const vrfs = selectedBulkVrfs();
      confirmDelete(`Delete ${vrfs.length} selected VRF${vrfs.length === 1 ? "" : "s"} and mark linked networks as missing VRF?`, () => {
        const names = new Set(vrfs.map((vrf) => vrf.name));
        appState.networks.forEach((network) => {
          if (names.has(network.vrf)) network.vrf = "";
        });
        appState.vrfs = appState.vrfs.filter((vrf) => !names.has(vrf.name));
        selectedBulkVrfIds.clear();
        commitState("Manage", `Deleted ${vrfs.length} selected VRF${vrfs.length === 1 ? "" : "s"}`, vrfs[0]?.site || "All Sites");
      });
    }

    document.getElementById("asset-bulk-delete")?.addEventListener("click", bulkDeleteAssets);
    document.getElementById("asset-bulk-edit")?.addEventListener("click", openBulkEditAssets);
    document.getElementById("asset-clear-selected")?.addEventListener("click", () => clearBulkSelection("assets"));
    document.getElementById("device-bulk-delete")?.addEventListener("click", bulkDeleteDevices);
    document.getElementById("device-bulk-edit")?.addEventListener("click", openBulkEditDevices);
    document.getElementById("device-clear-selected")?.addEventListener("click", () => clearBulkSelection("devices"));
    document.getElementById("network-bulk-edit")?.addEventListener("click", openBulkEditNetworks);
    document.getElementById("network-bulk-delete")?.addEventListener("click", bulkDeleteNetworks);
    document.getElementById("network-clear-selected")?.addEventListener("click", () => clearBulkSelection("networks"));
    document.getElementById("vrf-bulk-edit")?.addEventListener("click", openBulkEditVrfs);
    document.getElementById("vrf-bulk-delete")?.addEventListener("click", bulkDeleteVrfs);
    document.getElementById("vrf-clear-selected")?.addEventListener("click", () => clearBulkSelection("vrfs"));
    document.getElementById("manage-vrf-network-sort")?.addEventListener("click", () => {
      manageVrfNetworkSortDirection = manageVrfNetworkSortDirection === "asc" ? "desc" : "asc";
      renderVrfs();
      filterManagedTable("manage-vrfs");
    });
    document.getElementById("manage-network-util-sort")?.addEventListener("click", () => {
      manageNetworkUtilSortDirection = manageNetworkUtilSortDirection === "asc" ? "desc" : "asc";
      renderManageNetworks();
      filterManagedTable("manage-networks");
    });

    document.querySelectorAll("#view-change-log input, #view-change-log select").forEach((control) => {
      control.addEventListener("input", renderChangeLog);
      control.addEventListener("change", renderChangeLog);
    });

    function filterManagedTable(tableId) {
      const filters = [...document.querySelectorAll(`[data-table-filter="${tableId}"]`)]
        .map((input) => ({
          column: Number(input.dataset.col),
          exact: input.dataset.match === "exact",
          value: input.value.trim().toLowerCase()
        }))
        .filter((filter) => filter.value);
      const selectedNetworkTenants = tableId === "manage-networks"
        ? selectedManageNetworkTenantFilters().map((tenant) => tenant.toLowerCase())
        : [];
      const body = document.getElementById(`${tableId}-body`);
      if (!body) return;
      body.querySelectorAll("tr").forEach((row) => {
        const matches = filters.every((filter) => {
          const cellText = row.children[filter.column]?.textContent?.trim().toLowerCase() || "";
          return filter.exact ? cellText === filter.value : cellText.includes(filter.value);
        });
        const tenantMatches = !selectedNetworkTenants.length
          || selectedNetworkTenants.includes(row.children[4]?.textContent?.trim().toLowerCase() || "");
        row.hidden = !matches || !tenantMatches;
      });
    }

    function filterManagedTables() {
      [...new Set([...document.querySelectorAll("[data-table-filter]")].map((input) => input.dataset.tableFilter))]
        .forEach(filterManagedTable);
    }

    function clearManagedTableFilters(tableId) {
      document.querySelectorAll(`[data-table-filter="${tableId}"]`).forEach((control) => {
        control.value = "";
      });
      if (tableId === "manage-networks") clearTenancyFilters("manage-network");
      filterManagedTable(tableId);
    }

    document.querySelectorAll("[data-table-filter]").forEach((control) => {
      control.addEventListener("input", () => filterManagedTable(control.dataset.tableFilter));
      control.addEventListener("change", () => filterManagedTable(control.dataset.tableFilter));
    });
    document.querySelectorAll("[data-clear-table-filters]").forEach((button) => {
      button.addEventListener("click", () => clearManagedTableFilters(button.dataset.clearTableFilters));
    });

    function clearChangeLogFilters() {
      ["change-filter-datetime", "change-filter-page", "change-filter-description", "change-filter-user"].forEach((id) => {
        const control = document.getElementById(id);
        if (control) control.value = "";
      });
      const start = document.getElementById("change-range-start");
      const end = document.getElementById("change-range-end");
      const panel = document.getElementById("change-range-panel");
      if (start) start.value = "";
      if (end) end.value = "";
      if (panel) panel.hidden = true;
      renderChangeLog();
    }
    document.getElementById("clear-change-filters")?.addEventListener("click", clearChangeLogFilters);

    document.getElementById("change-range-toggle")?.addEventListener("click", () => {
      const panel = document.getElementById("change-range-panel");
      if (panel) panel.hidden = !panel.hidden;
    });

    document.getElementById("change-range-apply")?.addEventListener("click", () => {
      const start = document.getElementById("change-range-start")?.value || "";
      const end = document.getElementById("change-range-end")?.value || "";
      const input = document.getElementById("change-filter-datetime");
      if (input) {
        const displayStart = dateTimeLocalToDisplay(start);
        const displayEnd = dateTimeLocalToDisplay(end);
        input.value = displayStart && displayEnd ? `${displayStart} to ${displayEnd}` : (displayStart || displayEnd);
      }
      document.getElementById("change-range-panel").hidden = true;
      renderChangeLog();
    });

    document.getElementById("change-range-clear")?.addEventListener("click", () => {
      document.getElementById("change-range-start").value = "";
      document.getElementById("change-range-end").value = "";
      document.getElementById("change-filter-datetime").value = "";
      document.getElementById("change-range-panel").hidden = true;
      renderChangeLog();
    });

    function scopedFieldValue(scope, name) {
      return scope.querySelector(`[data-field="${name}"]`)?.value.trim() || "";
    }

    function fieldValue(name) {
      return scopedFieldValue(modalBody, name);
    }

    function namingConfigFromModal(objectType = "device", context = {}, sourceTemplate = {}) {
      const draft = currentTemplateNamingDraft(objectType, sourceTemplate);
      const pattern = resolveTemplateNaming(draft, objectType).pattern || draft.customNamingPattern || "";
      const namingExample = pattern
        ? (objectType === "asset"
          ? assetNameForTemplate({ ...draft, asset: context.assetType || draft.asset, model: context.model || draft.model }, new Set(), context.site || defaultAssetSite())
          : deviceNameForTemplate({ ...draft, name: context.device || draft.name, tla: context.deviceTla || draft.tla }, context.network || appState.networks[0], new Set(), context.asset || "ASSET", context.site || defaultAssetSite(), context.ip || "10.50.10.3"))
        : "";
      return {
        namingMode: draft.namingMode,
        namingRuleId: draft.namingRuleId,
        customNamingPattern: draft.customNamingPattern,
        namingTokens: namingPatternTokens(pattern),
        namingExample,
        allowManualOverride: draft.allowManualOverride
      };
    }

    function modalForScope(scope) {
      return scope?.closest?.(".modal") || modalShell;
    }

    function feedbackForScope(scope) {
      const modal = modalForScope(scope);
      if (!modal) return null;
      let feedback = modal.querySelector(".modal-feedback");
      if (!feedback) {
        const header = modal.querySelector(".modal-header");
        if (!header) return null;
        feedback = document.createElement("div");
        feedback.className = "modal-feedback";
        feedback.setAttribute("role", "status");
        feedback.setAttribute("aria-live", "polite");
        feedback.hidden = true;
        header.insertBefore(feedback, header.querySelector(".icon-btn") || null);
      }
      return feedback;
    }

    function clearScopedFormError(scope = modalBody) {
      scope?.querySelectorAll?.(".form-error").forEach((item) => item.remove());
      const feedback = feedbackForScope(scope);
      if (!feedback) return;
      feedback.hidden = true;
      feedback.textContent = "";
      feedback.className = "modal-feedback";
    }

    function setScopedFormError(scope, message) {
      if (!scope) return;
      clearScopedFormError(scope);
      const feedback = feedbackForScope(scope);
      if (!feedback) {
        scope.insertAdjacentHTML("afterbegin", `<div class="form-error">${escapeHtml(message)}</div>`);
        return;
      }
      feedback.className = "modal-feedback form-error";
      feedback.textContent = message;
      feedback.hidden = false;
    }

    function setFormError(message) {
      setScopedFormError(modalBody, message);
    }

    function isValidIp(ip) {
      const parts = ip.split(".");
      return parts.length === 4 && parts.every((part) => part !== "" && Number(part) >= 0 && Number(part) <= 255);
    }

    function csvEscape(value) {
      const text = String(value ?? "");
      return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }

    function downloadCsv(filename, rows) {
      const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      URL.revokeObjectURL(link.href);
      link.remove();
    }

    function downloadIpamTemplate() {
      downloadCsv("raptor-ipam-template.csv", [
        ["Asset Name", "IP address", "Device Name"],
        ["DT148", "10.60.10.1", "NSMOT-SWI001"]
      ]);
    }

    function exportIpamCsv() {
      const rows = [["Asset Name", "IP address", "Device Name"]];
      appState.devices
        .filter((device) => siteIsAllowed(device.site))
        .forEach((device) => rows.push([deviceAssetName(device), device.ip || "", device.name]));
      downloadCsv("raptor-ipam-export.csv", rows);
    }

    function parseCsv(text) {
      const rows = [];
      let row = [];
      let cell = "";
      let inQuotes = false;
      for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        const next = text[index + 1];
        if (char === '"') {
          if (inQuotes && next === '"') {
            cell += '"';
            index += 1;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === "," && !inQuotes) {
          row.push(cell.trim());
          cell = "";
        } else if ((char === "\n" || char === "\r") && !inQuotes) {
          if (char === "\r" && next === "\n") index += 1;
          row.push(cell.trim());
          if (row.some(Boolean)) rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += char;
        }
      }
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      return rows;
    }

    function normaliseCsvHeader(value) {
      return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    }

    function headerIndex(headers, aliases) {
      const normalised = headers.map(normaliseCsvHeader);
      return aliases.map(normaliseCsvHeader).map((alias) => normalised.indexOf(alias)).find((index) => index >= 0) ?? -1;
    }

    function parseIpamCsv(text) {
      const rows = parseCsv(text);
      const errors = [];
      const warnings = [];
      if (rows.length < 2) {
        return { rows: [], errors: ["The CSV needs a header row and at least one data row."], warnings };
      }
      const headers = rows[0];
      const indexes = {
        assetName: headerIndex(headers, ["Asset Name", "Asset"]),
        ipAddress: headerIndex(headers, ["IP address", "IP", "IPAddress"]),
        deviceName: headerIndex(headers, ["Device Name", "Device"])
      };
      Object.entries(indexes).forEach(([key, index]) => {
        if (index < 0) errors.push(`Missing required column: ${key === "assetName" ? "Asset Name" : key === "ipAddress" ? "IP address" : "Device Name"}.`);
      });
      if (errors.length) return { rows: [], errors, warnings };

      const seenIps = new Set();
      const mapped = rows.slice(1).map((cells, index) => ({
        rowNumber: index + 2,
        assetName: cells[indexes.assetName]?.trim() || "",
        ipAddress: cells[indexes.ipAddress]?.trim() || "",
        deviceName: cells[indexes.deviceName]?.trim() || ""
      })).filter((item) => item.assetName || item.ipAddress || item.deviceName);

      mapped.forEach((item) => {
        if (!item.assetName) errors.push(`Row ${item.rowNumber}: Asset Name is required.`);
        if (!item.deviceName) errors.push(`Row ${item.rowNumber}: Device Name is required.`);
        if (!isValidIp(item.ipAddress)) errors.push(`Row ${item.rowNumber}: ${item.ipAddress || "blank"} is not a valid IP address.`);
        if (seenIps.has(item.ipAddress)) errors.push(`Row ${item.rowNumber}: duplicate IP address ${item.ipAddress}.`);
        seenIps.add(item.ipAddress);
      });
      if (!mapped.length) errors.push("No import rows were found.");
      return { rows: mapped, errors, warnings };
    }

    function prefixMask(prefix) {
      return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    }

    function inferImportNetwork(rows) {
      const numbers = rows.map((row) => ipToNumber(row.ipAddress)).sort((a, b) => a - b);
      const min = numbers[0] || 0;
      const max = numbers[numbers.length - 1] || min;
      let xor = (min ^ max) >>> 0;
      let prefix = 32;
      while (xor > 0) {
        prefix -= 1;
        xor >>>= 1;
      }
      prefix = Math.max(20, Math.min(30, prefix));
      const networkNumber = min & prefixMask(prefix);
      return {
        site: effectiveSiteFilter() || defaultAssetSite(),
        tenant: appState.tenants[0]?.name || "FMS",
        network: numberToIp(networkNumber),
        subnet: `/${prefix}`,
        gateway: numberToIp(networkNumber + 1),
        vlan: "",
        vlanName: "Imported IPAM",
        vrf: appState.vrfs[0]?.name || "Default",
        function: "Imported IPAM",
        apn: "-"
      };
    }

    function renderImportFeedback(result) {
      const box = document.getElementById("ipam-import-feedback");
      if (!box) return;
      const messages = result.errors.length ? result.errors : [`Validated ${result.rows.length} row${result.rows.length === 1 ? "" : "s"}.`];
      box.hidden = false;
      box.className = `import-feedback ${result.errors.length ? "error" : "success"}`;
      box.innerHTML = `<strong>${result.errors.length ? "Import needs fixing" : "Ready to continue"}</strong><ul class="feedback-list">${messages.map((message) => `<li>${escapeHtml(message)}</li>`).join("")}</ul>`;
      if (result.errors.length) {
        setFormError(`Import needs fixing: ${messages[0]}`);
      } else {
        clearScopedFormError(modalBody);
      }
    }

    async function importIpamCsvFromModal() {
      const file = modalBody.querySelector('[data-field="csvFile"]')?.files?.[0];
      if (!file) {
        setFormError("Choose an IPAM CSV file first.");
        return false;
      }
      const result = parseIpamCsv(await file.text());
      renderImportFeedback(result);
      if (result.errors.length) return false;
      pendingIpamImport = result;
      openFinaliseIpamImport(result);
      return false;
    }

    function networkImportFields(details, selectedNetworkId = "") {
      const hasExistingNetworks = filterByAllowedSite(appState.networks).length > 0;
      const defaultTarget = selectedNetworkId ? "existing" : "create";
      return `
        <div class="form-note">Validated ${pendingIpamImport?.rows.length || 0} allocation row${pendingIpamImport?.rows.length === 1 ? "" : "s"}. Select an existing network or create a network below before importing.</div>
        <div class="two-col">
          <div class="field"><label>Import target</label><select data-field="importTarget">
            ${hasExistingNetworks ? `<option value="existing"${defaultTarget === "existing" ? " selected" : ""}>Use existing network</option>` : ""}
            <option value="create"${defaultTarget === "create" ? " selected" : ""}>Create new network</option>
          </select></div>
          <div class="field" data-import-existing-network-field><label>Existing network</label><select data-field="existingNetworkId">${importNetworkOptionsHtml(selectedNetworkId)}</select></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Site</label><select data-field="site" data-import-network-detail${siteSelectAttributes()}>${siteOptionsHtml(details.site)}</select></div>
          <div class="field"><label>Tenant</label><select data-field="tenant" data-import-network-detail>${tenantOptionsHtml(details.tenant)}</select></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Network address</label><input data-field="network" data-import-network-detail value="${escapeHtml(details.network)}"></div>
          <div class="field"><label>Subnet</label><select data-field="subnet" data-import-network-detail>${subnetOptionsHtml(details.subnet)}</select></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Gateway</label><input data-field="gateway" data-import-network-detail value="${escapeHtml(details.gateway)}"></div>
          <div class="field"><label>VLAN #</label><input data-field="vlan" data-import-network-detail value="${escapeHtml(details.vlan)}" placeholder="2098"></div>
        </div>
        <div class="two-col">
          <div class="field"><label>VLAN name</label><input data-field="vlanName" data-import-network-detail value="${escapeHtml(details.vlanName)}"></div>
          <div class="field"><label>VRF</label><select data-field="vrf" data-import-network-detail>${vrfOptionsHtml(details.vrf)}</select></div>
        </div>
        <div class="two-col">
          <div class="field"><label>Function</label><input data-field="function" data-import-network-detail value="${escapeHtml(details.function)}"></div>
          <div class="field"><label>APN</label><input data-field="apn" data-import-network-detail value="${escapeHtml(details.apn)}"></div>
        </div>`;
    }

    function openFinaliseIpamImport(result) {
      const details = inferImportNetwork(result.rows);
      const selectedNetworkId = suggestedImportNetworkId(details, result.rows);
      activeModalKind = "finalise-ipam-import";
      modalShell.classList.remove("asset-builder-modal", "workspace-modal");
      modalShell.classList.add("wide-modal");
      modalTitle.textContent = "Finalise IPAM import";
      modalBody.innerHTML = networkImportFields(selectedNetworkId ? networkDetailsFromRecord(findNetwork(selectedNetworkId)) : details, selectedNetworkId);
      modalConfirm.hidden = false;
      modalConfirm.textContent = "IMPORT";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
      bindFinaliseIpamImportControls();
    }

    function ipWithinImportNetwork(ip, network, subnet) {
      const start = ipToNumber(network);
      const total = 2 ** (32 - Number(subnet.replace("/", "")));
      const value = ipToNumber(ip);
      return value >= start && value <= start + total - 1;
    }

    function importRowsFitNetwork(rows, networkRecord) {
      return rows.every((row) => ipWithinImportNetwork(row.ipAddress, networkRecord.network, networkRecord.subnet));
    }

    function networkDetailsFromRecord(networkRecord) {
      return {
        site: networkRecord.site,
        tenant: networkRecord.tenant,
        network: networkRecord.network,
        subnet: networkRecord.subnet,
        gateway: networkRecord.gateway,
        vlan: networkRecord.vlan,
        vlanName: networkRecord.vlanName,
        vrf: networkRecord.vrf,
        function: networkRecord.function,
        apn: networkRecord.apn
      };
    }

    function suggestedImportNetworkId(details, rows) {
      const candidates = filterByAllowedSite(appState.networks).filter((networkRecord) => importRowsFitNetwork(rows, networkRecord));
      const exact = candidates.find((networkRecord) => networkRecord.site === details.site && networkRecord.network === details.network && networkRecord.subnet === details.subnet);
      return (exact || candidates[0])?.id || "";
    }

    function applyImportNetworkFields(details) {
      Object.entries(details).forEach(([field, value]) => {
        const control = modalBody.querySelector(`[data-field="${field}"]`);
        if (control) control.value = value || "";
      });
    }

    function syncFinaliseIpamImportTarget() {
      if (activeModalKind !== "finalise-ipam-import") return;
      const usingExisting = fieldValue("importTarget") === "existing";
      const existingField = modalBody.querySelector("[data-import-existing-network-field]");
      const detailControls = modalBody.querySelectorAll("[data-import-network-detail]");
      if (existingField) existingField.hidden = !usingExisting;
      if (usingExisting) {
        const networkRecord = findNetwork(fieldValue("existingNetworkId"));
        if (networkRecord) applyImportNetworkFields(networkDetailsFromRecord(networkRecord));
      }
      detailControls.forEach((control) => {
        if (control.tagName === "SELECT") control.disabled = usingExisting || (control.dataset.field === "site" && !roleHasAllSites());
        else control.readOnly = usingExisting;
      });
    }

    function bindFinaliseIpamImportControls() {
      modalBody.querySelector('[data-field="importTarget"]')?.addEventListener("change", syncFinaliseIpamImportTarget);
      modalBody.querySelector('[data-field="existingNetworkId"]')?.addEventListener("change", syncFinaliseIpamImportTarget);
      syncFinaliseIpamImportTarget();
    }

    function finaliseIpamImportFromModal() {
      if (!pendingIpamImport?.rows?.length) {
        setFormError("There is no validated CSV import waiting.");
        return false;
      }
      const importTarget = fieldValue("importTarget") || "create";
      let site = fieldValue("site");
      let tenant = fieldValue("tenant");
      let network = fieldValue("network");
      let subnet = fieldValue("subnet").startsWith("/") ? fieldValue("subnet") : `/${fieldValue("subnet")}`;
      let gateway = fieldValue("gateway");
      let vlan = fieldValue("vlan");
      let vlanName = fieldValue("vlanName");
      let networkRecord = null;
      if (importTarget === "existing") {
        networkRecord = findNetwork(fieldValue("existingNetworkId"));
        if (!networkRecord) {
          setFormError("Select an existing network for this import.");
          return false;
        }
        ({ site, tenant, network, subnet, gateway, vlan, vlanName } = networkDetailsFromRecord(networkRecord));
      }
      if (!site || !tenant || !network || !subnet || !gateway || !vlan || !vlanName) {
        setFormError("Site, tenant, network, subnet, gateway, VLAN #, and VLAN name are required.");
        return false;
      }
      if (!isValidIp(network) || !isValidIp(gateway)) {
        setFormError("Network and gateway must be valid IPv4 addresses.");
        return false;
      }
      const outside = pendingIpamImport.rows.find((row) => !ipWithinImportNetwork(row.ipAddress, network, subnet));
      if (outside) {
        setFormError(`Row ${outside.rowNumber}: ${outside.ipAddress} is outside ${network}${subnet}.`);
        return false;
      }

      const idSeed = `${site}-${vlan}-${network}`;
      if (!networkRecord) {
        const duplicateNetwork = appState.networks.find((item) => item.site === site && item.network === network && item.subnet === subnet);
        if (duplicateNetwork) {
          setFormError("That network already exists. Choose Use existing network to import into it.");
          return false;
        }
      }
      if (!networkRecord) {
        networkRecord = {
          id: uniqueRecordId("net", idSeed, appState.networks),
          site,
          tenant,
          vrf: fieldValue("vrf") || "Default",
          network,
          subnet,
          gateway,
          vlan,
          vlanName,
          function: fieldValue("function") || vlanName,
          util: 0,
          apn: fieldValue("apn") || "-"
        };
        appState.networks.push(networkRecord);
      }
      ensureVrfRecord(networkRecord.vrf, site);

      pendingIpamImport.rows.forEach((row) => {
        let asset = appState.assets.find((item) => item.name.toLowerCase() === row.assetName.toLowerCase());
        if (!asset) {
          asset = {
            id: uniqueRecordId("asset", row.assetName, appState.assets),
            name: row.assetName,
            site,
            type: "Imported",
            model: "",
            tenancies: [tenant],
            networkId: networkRecord.id,
            status: "Active"
          };
          appState.assets.push(asset);
        } else {
          asset.site = site;
          asset.networkId = networkRecord.id;
          asset.tenancies = [...new Set([...(asset.tenancies || []), tenant])];
        }
        let device = appState.devices.find((item) => item.ip === row.ipAddress)
          || appState.devices.find((item) => item.assetId === asset.id && item.name.toLowerCase() === row.deviceName.toLowerCase());
        if (!device) {
          device = { id: uniqueRecordId("dev", `${row.deviceName}-${row.ipAddress}`, appState.devices) };
          appState.devices.push(device);
        }
        Object.assign(device, {
          name: row.deviceName,
          equipment: device.equipment || "Imported",
          deviceTemplateId: device.deviceTemplateId || "",
          assetId: asset.id,
          site,
          tenant,
          function: networkRecord.function || vlanName,
          ip: row.ipAddress,
          networkId: networkRecord.id,
          vlan,
          orphan: false,
          firmware: targetFirmwareForDevice({ model: device.model || "", equipment: device.equipment || "Imported" })
        });
      });

      selectedNetworkId = networkRecord.id;
      pendingIpamImport = null;
      return commitState("IPAM", `Imported ${network}${subnet} from IPAM CSV`, site);
    }

    async function handleModalSubmit() {
      if (modalConfirm.hidden) return true;
      if (activeModalKind === "confirm-delete") {
        const action = pendingConfirmAction;
        pendingConfirmAction = null;
        if (typeof action === "function") action();
        return true;
      }
      if (activeModalKind === "confirm-ip-reallocation") {
        const action = pendingConfirmAction;
        pendingConfirmAction = null;
        if (typeof action === "function") return action() !== false;
        return true;
      }
      if (activeModalKind === "create-site") return createSiteFromModal();
      if (activeModalKind === "create-tenant") return createTenantFromModal();
      if (activeModalKind === "create-vrf") return createVrfFromModal();
      if (activeModalKind === "create-network") return createNetworkFromModal();
      if (activeModalKind === "import-ipam") return importIpamCsvFromModal();
      if (activeModalKind === "finalise-ipam-import") return finaliseIpamImportFromModal();
      if (activeModalKind === "create-asset-template") return createAssetTemplateFromModal();
      if (activeModalKind === "asset") return createAssetFromModal();
      if (activeModalKind === "device") return createDeviceFromModal();
      if (activeModalKind === "create-equipment") return createDeviceTemplateFromModal();
      if (activeModalKind === "create-role-map") return createRoleMapFromModal();
      if (activeModalKind === "edit-site") return editSiteFromModal();
      if (activeModalKind === "edit-tenant") return editTenantFromModal();
      if (activeModalKind === "edit-vrf") return editVrfFromModal();
      if (activeModalKind === "edit-network") return editNetworkFromModal();
      if (activeModalKind === "edit-asset-template") return editAssetTemplateFromModal();
      if (activeModalKind === "edit-asset") return editAssetFromModal();
      if (activeModalKind === "edit-device-template") return editDeviceTemplateFromModal();
      if (activeModalKind === "edit-device") return editDeviceFromModal();
      if (activeModalKind === "edit-role-map") return editRoleMapFromModal();
      if (activeModalKind === "bulk-edit-assets") return bulkEditAssetsFromModal();
      if (activeModalKind === "bulk-edit-devices") return bulkEditDevicesFromModal();
      if (activeModalKind === "bulk-edit-networks") return bulkEditNetworksFromModal();
      if (activeModalKind === "bulk-edit-vrfs") return bulkEditVrfsFromModal();
      if (activeModalKind === "bulk-edit-allocations") return bulkEditAllocationsFromModal();
      if (activeModalKind === "bulk-unassign-allocations") return bulkUnassignAllocationsFromModal();
      if (activeModalKind === "assign-ip") return assignIpFromModal();
      if (activeModalKind === "unassign-ip") return unassignIpFromModal();
      if (activeModalKind === "create-firmware") return createFirmwareFromModal();
      if (activeModalKind === "edit-firmware") return editFirmwareFromModal();
      return true;
    }

    function commitState(area, change, site = "") {
      addChange(area, change, site);
      saveState();
      renderAll();
      return true;
    }

    function confirmDelete(message, onYes) {
      activeModalKind = "confirm-delete";
      pendingConfirmAction = onYes;
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = "Confirm delete";
      modalBody.innerHTML = `<p>${escapeHtml(message)}</p>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "Yes";
      modalCancel.textContent = "No";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function confirmIpReallocation(device, newIp, onOk) {
      activeModalKind = "confirm-ip-reallocation";
      pendingConfirmAction = onOk;
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = "Confirm Allocation";
      modalBody.innerHTML = `
        <p>Are you sure you want to allocate <strong>${escapeHtml(device.name)}</strong> to <strong>${escapeHtml(newIp)}</strong>?</p>
        <p>It is currently assigned to <strong>${escapeHtml(device.ip)}</strong></p>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "OK";
      modalCancel.textContent = "CANCEL";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function createSiteFromModal() {
      const name = fieldValue("name");
      const tla = fieldValue("tla").toUpperCase();
      const description = fieldValue("description");
      if (!name || !tla) {
        setFormError("Site name and TLA are required.");
        return false;
      }
      if (appState.sites.some((site) => site.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That site already exists.");
        return false;
      }
      appState.sites.push({ id: `site-${slug(name)}`, name, tla, description });
      siteTlaLookup[name] = tla;
      return commitState("Manage", `Created ${name} site`, name);
    }

    function editSiteFromModal() {
      const site = appState.sites.find((item) => item.id === activeEditId);
      if (!site) {
        setFormError("Site could not be found.");
        return false;
      }
      const oldName = site.name;
      const name = fieldValue("name");
      const tla = fieldValue("tla").toUpperCase();
      const description = fieldValue("description");
      if (!name || !tla) {
        setFormError("Site name and TLA are required.");
        return false;
      }
      if (appState.sites.some((item) => item.id !== site.id && item.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That site already exists.");
        return false;
      }
      Object.assign(site, { name, tla, description });
      siteTlaLookup[name] = tla;
      appState.networks.forEach((network) => {
        if (network.site === oldName) network.site = name;
      });
      appState.assets.forEach((asset) => {
        if (asset.site === oldName) asset.site = name;
      });
      appState.devices.forEach((device) => {
        if (device.site === oldName) device.site = name;
      });
      if (roleHasAllSites() && globalSiteFilter.value === oldName) globalSiteFilter.value = name;
      return commitState("Manage", `Updated ${name} site`, name);
    }

    function createTenantFromModal() {
      const displayName = fieldValue("displayName");
      const name = fieldValue("name");
      const description = fieldValue("description");
      if (!name) {
        setFormError("Tenant TLA is required.");
        return false;
      }
      if (appState.tenants.some((tenant) => tenant.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That tenant already exists.");
        return false;
      }
      appState.tenants.push({ id: `tenant-${slug(name)}`, displayName, name, description });
      return commitState("Manage", `Created ${name} tenant`, "All Sites");
    }

    function editTenantFromModal() {
      const tenant = appState.tenants.find((item) => item.id === activeEditId);
      if (!tenant) {
        setFormError("Tenant could not be found.");
        return false;
      }
      const oldName = tenant.name;
      const displayName = fieldValue("displayName");
      const name = fieldValue("name");
      const description = fieldValue("description");
      if (!name) {
        setFormError("Tenant TLA is required.");
        return false;
      }
      if (appState.tenants.some((item) => item.id !== tenant.id && item.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That tenant already exists.");
        return false;
      }
      tenant.displayName = displayName;
      tenant.name = name;
      tenant.description = description;
      appState.networks.forEach((network) => {
        if (network.tenant === oldName) network.tenant = name;
      });
      appState.devices.forEach((device) => {
        if (device.tenant === oldName) device.tenant = name;
      });
      appState.assets.forEach((asset) => {
        asset.tenancies = asset.tenancies.map((tenantName) => tenantName === oldName ? name : tenantName);
      });
      return commitState("Manage", `Updated ${name} tenant`, "All Sites");
    }

    function createVrfFromModal() {
      const name = fieldValue("name");
      const site = fieldValue("site");
      const description = fieldValue("description");
      if (!name) {
        setFormError("VRF name is required.");
        return false;
      }
      if (!site) {
        setFormError("Site is required.");
        return false;
      }
      if (appState.vrfs.some((vrf) => vrf.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That VRF already exists.");
        return false;
      }
      appState.vrfs.push({ id: vrfId(name), name, site, description });
      return commitState("Manage", `Created ${name} VRF`, site);
    }

    function editVrfFromModal() {
      const oldName = activeEditId;
      const name = fieldValue("name");
      const site = fieldValue("site");
      const description = fieldValue("description");
      if (!name) {
        setFormError("VRF name is required.");
        return false;
      }
      if (!site) {
        setFormError("Site is required.");
        return false;
      }
      if (appState.vrfs.some((vrf) => vrf.name !== oldName && vrf.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That VRF already exists.");
        return false;
      }
      const vrf = appState.vrfs.find((item) => item.name === oldName);
      if (vrf) {
        const oldSite = vrf.site || siteForVrf(oldName, appState.networks);
        vrf.name = name;
        vrf.site = site;
        vrf.description = description;
        if (oldSite && oldSite !== site) {
          appState.networks.forEach((network) => {
            if (network.vrf === oldName) network.vrf = "";
          });
        }
      } else {
        appState.vrfs.push({ id: vrfId(name), name, site, description });
      }
      appState.networks.forEach((network) => {
        const vrfRecord = appState.vrfs.find((item) => item.name === name);
        if (network.vrf === oldName && (!vrfRecord?.site || vrfRecord.site === network.site)) network.vrf = name;
      });
      return commitState("Manage", `Updated ${name} VRF`, site);
    }

    function ensureVrfRecord(name, site = "") {
      if (!name) return;
      const vrf = appState.vrfs.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (vrf) {
        if (!vrf.site && site) vrf.site = site;
        return;
      }
      appState.vrfs.push({ id: vrfId(name), name, site, description: "Created from a network record." });
    }

    function createNetworkFromModal() {
      syncNetworkModalFields();
      const site = fieldValue("site");
      const tenant = fieldValue("tenant");
      const network = fieldValue("network");
      const subnet = normaliseSubnetValue(fieldValue("subnet"));
      const gateway = fieldValue("gateway");
      const vlan = fieldValue("vlan");
      const vlanName = fieldValue("vlanName");
      if (!site || !tenant || !network || !subnet || !gateway || !vlan || !vlanName) {
        setFormError("Site, tenant, network, subnet, gateway, VLAN #, and VLAN name are required.");
        return false;
      }
      if (!allowedNetworkSubnet(subnet)) {
        setFormError("Subnet must be between /20 and /30.");
        return false;
      }
      if (!isValidIp(network) || !isValidIp(gateway)) {
        setFormError("Network and gateway must be valid IPv4 addresses.");
        return false;
      }
      const id = `net-${slug(`${site}-${vlan}-${network}`)}`;
      if (appState.networks.some((item) => item.id === id || item.network === network)) {
        setFormError("That network already exists.");
        return false;
      }
      const newNetwork = {
        id,
        site,
        tenant,
        vrf: fieldValue("vrf") || "Default",
        network,
        subnet,
        gateway,
        vlan,
        vlanName,
        function: fieldValue("function") || vlanName,
        util: 0,
        apn: isLteTenantName(tenant) ? fieldValue("apn") || "-" : "-"
      };
      appState.networks.push(newNetwork);
      ensureVrfRecord(newNetwork.vrf, site);
      selectedNetworkId = id;
      return commitState("IPAM", `Created ${network}${subnet}`, site);
    }

    function editNetworkFromModal() {
      syncNetworkModalFields();
      const networkRecord = findNetwork(activeEditId);
      if (!networkRecord) {
        setFormError("Network could not be found.");
        return false;
      }
      const site = fieldValue("site");
      const tenant = fieldValue("tenant");
      const network = fieldValue("network");
      const subnet = normaliseSubnetValue(fieldValue("subnet"));
      const gateway = fieldValue("gateway");
      const vlan = fieldValue("vlan");
      const vlanName = fieldValue("vlanName");
      if (!site || !tenant || !network || !subnet || !gateway || !vlan || !vlanName) {
        setFormError("Site, tenant, network, subnet, gateway, VLAN #, and VLAN name are required.");
        return false;
      }
      if (!allowedNetworkSubnet(subnet)) {
        setFormError("Subnet must be between /20 and /30.");
        return false;
      }
      if (!isValidIp(network) || !isValidIp(gateway)) {
        setFormError("Network and gateway must be valid IPv4 addresses.");
        return false;
      }
      if (appState.networks.some((item) => item.id !== networkRecord.id && item.network === network)) {
        setFormError("That network already exists.");
        return false;
      }
      Object.assign(networkRecord, {
        site,
        tenant,
        vrf: fieldValue("vrf") || "Default",
        network,
        subnet,
        gateway,
        vlan,
        vlanName,
        function: fieldValue("function") || vlanName,
        util: networkUtilisation({ ...networkRecord, network, subnet, gateway }),
        apn: isLteTenantName(tenant) ? fieldValue("apn") || "-" : "-"
      });
      ensureVrfRecord(networkRecord.vrf, site);
      selectedNetworkId = networkRecord.id;
      return commitState("Manage", `Updated ${network}${subnet}`, site);
    }

    function createAssetTemplateFromModal() {
      const asset = fieldValue("asset");
      const model = fieldValue("model");
      const acronym = fieldValue("acronym").toUpperCase();
      const defaultDevices = templateRowsFromModal();
      const devices = defaultDevices.length;
      const flagTemplateMismatchViolation = modalBody.querySelector('[data-field="flagTemplateMismatchViolation"]')?.checked !== false;
      const namingConfig = namingConfigFromModal("asset", { site: defaultAssetSite(), assetType: asset, model });
      if (!asset || !model) {
        setFormError("Asset and model are required.");
        return false;
      }
      if (!defaultDevices.length) {
        setFormError("Add at least one default device row.");
        return false;
      }
      if (appState.assetTemplates.some((template) => template.asset.toLowerCase() === asset.toLowerCase() && template.model.toLowerCase() === model.toLowerCase())) {
        setFormError("That asset template already exists.");
        return false;
      }
      appState.assetTemplates.push(normaliseAssetTemplate({ id: `asset-template-${slug(`${asset}-${model}`)}`, asset, model, acronym, devices, defaultDevices, flagTemplateMismatchViolation, ...namingConfig }));
      return commitState("Manage", `Created ${asset} ${model} asset template`, "All Sites");
    }

    function editAssetTemplateFromModal() {
      const template = appState.assetTemplates.find((item) => item.id === activeEditId);
      if (!template) {
        setFormError("Asset template could not be found.");
        return false;
      }
      const asset = fieldValue("asset");
      const model = fieldValue("model");
      const acronym = fieldValue("acronym").toUpperCase();
      const defaultDevices = templateRowsFromModal();
      const devices = defaultDevices.length;
      const flagTemplateMismatchViolation = modalBody.querySelector('[data-field="flagTemplateMismatchViolation"]')?.checked !== false;
      const namingConfig = namingConfigFromModal("asset", { site: defaultAssetSite(), assetType: asset, model }, template);
      if (!asset || !model) {
        setFormError("Asset and model are required.");
        return false;
      }
      if (!defaultDevices.length) {
        setFormError("Add at least one default device row.");
        return false;
      }
      Object.assign(template, normaliseAssetTemplate({ ...template, asset, model, acronym, devices, defaultDevices, flagTemplateMismatchViolation, ...namingConfig }));
      return commitState("Manage", `Updated ${asset} ${model} asset template`, "All Sites");
    }

    function createDeviceTemplateFromModal() {
      const name = fieldValue("name");
      const tla = fieldValue("tla") || deriveDeviceTla(name);
      const description = fieldValue("description");
      const interfaces = templateInterfacesFromModal();
      const requiresImsi = modalBody.querySelector('[data-field="requiresImsi"]')?.checked || false;
      const namingConfig = namingConfigFromModal("device", { site: defaultAssetSite(), device: name, deviceTla: tla, ip: "10.50.10.3", network: appState.networks[0] });
      const naming = namingConfig.customNamingPattern || namingRuleById(namingConfig.namingRuleId)?.pattern || "";
      if (!name || !tla) {
        setFormError("Template name and acronym are required.");
        return false;
      }
      if (!interfaces.length || interfaces.some((item) => !item.name)) {
        setFormError("Add at least one interface with an interface name.");
        return false;
      }
      if (appState.deviceTemplates.some((template) => template.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That device template already exists.");
        return false;
      }
      appState.deviceTemplates.push(normaliseDeviceTemplate({ id: `device-template-${slug(name)}`, name, tla, naming, description, requiresImsi, interfaces, ...namingConfig }));
      return commitState("Manage", `Created ${name} device template`, "All Sites");
    }

    function editDeviceTemplateFromModal() {
      const template = appState.deviceTemplates.find((item) => item.id === activeEditId);
      if (!template) {
        setFormError("Device template could not be found.");
        return false;
      }
      const name = fieldValue("name");
      const tla = fieldValue("tla") || deriveDeviceTla(name);
      const description = fieldValue("description");
      const interfaces = templateInterfacesFromModal();
      const requiresImsi = modalBody.querySelector('[data-field="requiresImsi"]')?.checked || false;
      const namingConfig = namingConfigFromModal("device", { site: defaultAssetSite(), device: name, deviceTla: tla, ip: "10.50.10.3", network: appState.networks[0] }, template);
      const naming = namingConfig.customNamingPattern || template.naming || namingRuleById(namingConfig.namingRuleId)?.pattern || "";
      if (!name || !tla) {
        setFormError("Template name and acronym are required.");
        return false;
      }
      if (!interfaces.length || interfaces.some((item) => !item.name)) {
        setFormError("Add at least one interface with an interface name.");
        return false;
      }
      Object.assign(template, normaliseDeviceTemplate({ ...template, name, tla, naming, description, requiresImsi, interfaces, ...namingConfig }));
      return commitState("Manage", `Updated ${name} device template`, "All Sites");
    }

    function createRoleMapFromModal() {
      const scope = fieldValue("scope") || "All Sites";
      const roleId = normaliseRole(fieldValue("roleId"));
      const groupName = fieldValue("groupName");
      const groupObjectId = fieldValue("groupObjectId") || "TBC";
      const authSource = fieldValue("authSource") || "AD / Entra ID";
      const status = fieldValue("status") || "Planned";
      if (!groupName) {
        setFormError("AD / Entra group is required.");
        return false;
      }
      appState.rbac = normaliseRbac(appState.rbac);
      const sites = scope === "All Sites" ? ["*"] : [scope];
      appState.rbac.mappings.push({
        id: uniqueRecordId("rbac", `${scope}-${roleId}-${groupName}`, appState.rbac.mappings),
        scope,
        scopeLabel: scope,
        sites,
        defaultSite: scope === "All Sites" ? "" : scope,
        roleId,
        groupName,
        groupObjectId,
        authSource,
        status
      });
      appState.rbac = normaliseRbac(appState.rbac);
      return commitState("Manage", `Mapped ${groupName} to ${roleLabel(roleId)}`, scope);
    }

    function editRoleMapFromModal() {
      if (!canUse("technologySuperAdmin")) return false;
      appState.rbac = normaliseRbac(appState.rbac);
      const mapping = appState.rbac.mappings.find((item) => item.id === activeEditId);
      if (!mapping) return false;
      const scope = fieldValue("scope") || "All Sites";
      const roleId = normaliseRole(fieldValue("roleId"));
      const groupName = fieldValue("groupName");
      const groupObjectId = fieldValue("groupObjectId") || "TBC";
      const authSource = fieldValue("authSource") || "AD / Entra ID";
      const status = fieldValue("status") || "Planned";
      if (!groupName) {
        setFormError("AD / Entra group is required.");
        return false;
      }
      const sites = scope === "All Sites" ? ["*"] : [scope];
      Object.assign(mapping, {
        scope,
        scopeLabel: scope,
        sites,
        defaultSite: scope === "All Sites" ? "" : scope,
        roleId,
        groupName,
        groupObjectId,
        authSource,
        status
      });
      appState.rbac = normaliseRbac(appState.rbac);
      return commitState("Manage", `Updated ${groupName} RBAC mapping`, scope);
    }

    function deleteRoleMap(id) {
      if (!canUse("technologySuperAdmin")) return;
      appState.rbac = normaliseRbac(appState.rbac);
      const mapping = appState.rbac.mappings.find((item) => item.id === id);
      if (!mapping) return;
      const label = mapping.groupName || roleLabel(mapping.roleId);
      confirmDelete(`Delete RBAC mapping for ${label}?`, () => {
        appState.rbac.mappings = appState.rbac.mappings.filter((item) => item.id !== id);
        appState.rbac = normaliseRbac(appState.rbac);
        commitState("Manage", `Deleted ${label} RBAC mapping`, mapping.defaultSite || mapping.scope || "All Sites");
      });
    }

    function createFirmwareFromModal() {
      const equipment = fieldValue("equipment");
      const version = fieldValue("version");
      if (!equipment || !version) {
        setFormError("Model and desired version are required.");
        return false;
      }
      if (appState.firmwareTargets.some((target) => firmwareTargetModel(target).toLowerCase() === equipment.toLowerCase())) {
        setFormError("That model already has a firmware target.");
        return false;
      }
      appState.firmwareTargets.push({
        id: uniqueRecordId("firmware", equipment, appState.firmwareTargets),
        model: equipment,
        equipment,
        version,
        sites: fieldValue("sites") || "All Sites"
      });
      return commitState("Manage", `Created ${equipment} firmware target`, "All Sites");
    }

    function editFirmwareFromModal() {
      const target = appState.firmwareTargets.find((item) => item.id === activeEditId);
      if (!target) {
        setFormError("Firmware target could not be found.");
        return false;
      }
      const equipment = fieldValue("equipment");
      const version = fieldValue("version");
      if (!equipment || !version) {
        setFormError("Model and desired version are required.");
        return false;
      }
      Object.assign(target, {
        model: equipment,
        equipment,
        version,
        sites: fieldValue("sites") || "All Sites"
      });
      return commitState("Manage", `Updated ${equipment} firmware target`, "All Sites");
    }

    function createAssetFromModal() {
      syncAssetDraftRows();
      const name = fieldValue("name");
      const site = fieldValue("site");
      const template = findAssetTemplate(fieldValue("assetTemplateId"));
      const primaryNetwork = findNetwork(activeAssetDeviceDrafts[0]?.networkId) || findNetwork(defaultAssetNetworkId(site));
      if (!name || !site || !template || !primaryNetwork) {
        setFormError("Asset name, site, template, and at least one VLAN / subnet are required.");
        return false;
      }
      if (appState.assets.some((asset) => asset.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That asset already exists.");
        return false;
      }
      const seenIps = new Set();
      for (const draft of activeAssetDeviceDrafts) {
        const network = findNetwork(draft.networkId);
        if (!draft.name || !draft.networkId || !network) {
          setFormError("Each device row needs a name and VLAN / CIDR subnet.");
          return false;
        }
        if (!draft.ip) {
          const interfaceError = validateSecondaryDraftInterfaces(draft, seenIps);
          if (interfaceError) {
            setFormError(interfaceError);
            return false;
          }
          continue;
        }
        if (!isValidIp(draft.ip)) {
          setFormError(`${draft.ip || "IP"} is not a valid IPv4 address.`);
          return false;
        }
        if (!ipInNetwork(draft.ip, network)) {
          setFormError(`${draft.ip} is outside ${networkLabel(network)}.`);
          return false;
        }
        if (isSystemIpForNetwork(draft.ip, network)) {
          setFormError(`${draft.ip} is the network, gateway, or broadcast address and cannot be allocated.`);
          return false;
        }
        if (currentAddressRecords()[draft.ip] || seenIps.has(draft.ip)) {
          setFormError(`${draft.ip} is already used or duplicated in this asset.`);
          return false;
        }
        seenIps.add(draft.ip);
        const interfaceError = validateSecondaryDraftInterfaces(draft, seenIps);
        if (interfaceError) {
          setFormError(interfaceError);
          return false;
        }
      }

      const id = uniqueRecordId("asset", name, appState.assets);
      const tenancies = [...new Set(activeAssetDeviceDrafts.map((draft) => findNetwork(draft.networkId)?.tenant).filter(Boolean))];
      appState.assets.push({
        id,
        name,
        site,
        type: template.asset,
        model: template.model,
        templateId: template.id,
        tenancies,
        networkId: primaryNetwork.id,
        status: "Active"
      });
      activeAssetDeviceDrafts.forEach((draft) => {
        const network = findNetwork(draft.networkId);
        const deviceTemplate = findDeviceTemplate(draft.templateId);
        appState.devices.push({
          id: uniqueRecordId("dev", `${name}-${draft.name}-${draft.ip}`, appState.devices),
          name: draft.name,
          equipment: deviceTemplate?.name || draft.equipment || "Unknown",
          model: draft.model || "",
          deviceTemplateId: deviceTemplate?.id || draft.templateId || "",
          assetId: id,
          site,
          tenant: network?.tenant || draft.tenant || "",
          function: network?.function || draft.function || deviceTemplate?.name || "",
          ip: draft.ip,
          networkId: draft.networkId,
          imsi: draftRequiresImsi(draft) ? normaliseImsi(draft.imsi || "") : "",
          requiresImsi: Boolean(draft.requiresImsi || draftRequiresImsi(draft)),
          interfaces: serialiseDraftInterfaces(draft),
          vlan: network?.vlan || "",
          orphan: false,
          firmware: targetFirmwareForDevice({ model: draft.model || "", equipment: deviceTemplate?.name || draft.equipment || "Unknown" })
        });
      });
      selectedAssetId = id;
      return commitState("Asset", `Created ${name} with ${activeAssetDeviceDrafts.length} devices`, site);
    }

    function createDeviceFromModal() {
      const name = fieldValue("name");
      const rawNetworkId = fieldValue("networkId");
      const assetId = fieldValue("assetId");
      const asset = findAsset(assetId);
      const template = findDeviceTemplate(fieldValue("deviceTemplateId"));
      const model = fieldValue("model");
      const rawIp = fieldValue("ip");
      const selectedSite = fieldValue("site");
      const usesInterfaceNetworking = templateUsesInterfaceNetworking(template);
      const interfaceValues = deviceInterfaceValuesFromScope(modalBody, { name }, template, rawIp, rawNetworkId);
      const primary = usesInterfaceNetworking ? primaryInterfaceAssignment(interfaceValues, rawNetworkId, rawIp) : null;
      const networkId = primary?.networkId || rawNetworkId;
      const network = primary?.network || findNetwork(networkId);
      const interfaceError = validateDeviceInterfaceValues(interfaceValues);
      const ip = primary?.ip || rawIp || "";
      const tenant = primary?.tenant || fieldValue("tenant") || network?.tenant || "";
      const imsi = deviceImsiFromScope(modalBody, template, networkId);
      const site = selectedSite || asset?.site || network?.site || effectiveSiteFilter() || defaultAssetSite();
      if (!name) {
        setFormError("Device name is required.");
        return false;
      }
      if (interfaceError) {
        setFormError(interfaceError);
        return false;
      }
      if (ip && !network) {
        setFormError("Select a VLAN / CIDR subnet before assigning an IP.");
        return false;
      }
      if (ip && !isValidIp(ip)) {
        setFormError("IP must be a valid IPv4 address.");
        return false;
      }
      const networkRow = [...document.querySelectorAll("#ipam-table tbody tr")].find((row) => row.dataset.id === networkId);
      if (ip && networkRow && !ipInSubnet(ip, networkRow)) {
        setFormError("IP must sit inside the selected network.");
        return false;
      }
      if (ip && (currentAddressRecords()[ip] || (networkRow && systemAddressRecord(ip, networkRow)))) {
        setFormError("That IP is already used or unavailable.");
        return false;
      }
      const id = uniqueRecordId("dev", `${name}-${ip || "no-ip"}`, appState.devices);
      appState.devices.push({
        id,
        name,
        equipment: template?.name || "Unknown",
        model,
        deviceTemplateId: template?.id || "",
        assetId,
        site,
        tenant,
        function: fieldValue("function") || network?.function || template?.name || "",
        ip,
        networkId,
        imsi,
        requiresImsi: Boolean(imsi || deviceTemplateRequiresImsi(template)),
        interfaces: interfaceValues,
        vlan: network?.vlan || "",
        orphan: !assetId,
        firmware: targetFirmwareForDevice({ model, equipment: template?.name || "Unknown" })
      });
      return commitState("Device", ip ? `Added ${name} at ${ip}` : `Added ${name} without IP`, site);
    }

    function editAssetFromModal() {
      const asset = findAsset(activeEditId);
      if (!asset) {
        setFormError("Asset could not be found.");
        return false;
      }
      syncAssetDraftRows();
      const name = fieldValue("name");
      const site = fieldValue("site");
      const template = findAssetTemplate(fieldValue("assetTemplateId"));
      const primaryNetwork = findNetwork(activeAssetDeviceDrafts[0]?.networkId) || findNetwork(defaultAssetNetworkId(site));
      if (!name || !site || !primaryNetwork || !activeAssetDeviceDrafts.length) {
        setFormError("Asset name, site, and at least one VLAN / subnet are required.");
        return false;
      }
      if (appState.assets.some((item) => item.id !== asset.id && item.name.toLowerCase() === name.toLowerCase())) {
        setFormError("That asset already exists.");
        return false;
      }
      const seenIps = new Set();
      for (const draft of activeAssetDeviceDrafts) {
        const network = findNetwork(draft.networkId);
        if (!draft.name || !draft.networkId || !network) {
          setFormError("Each device row needs a name and VLAN / CIDR subnet.");
          return false;
        }
        if (!draft.ip) {
          const interfaceError = validateSecondaryDraftInterfaces(draft, seenIps, asset.id);
          if (interfaceError) {
            setFormError(interfaceError);
            return false;
          }
          continue;
        }
        if (!isValidIp(draft.ip)) {
          setFormError(`${draft.ip || "IP"} is not a valid IPv4 address.`);
          return false;
        }
        if (!ipInNetwork(draft.ip, network)) {
          setFormError(`${draft.ip} is outside ${networkLabel(network)}.`);
          return false;
        }
        if (isSystemIpForNetwork(draft.ip, network)) {
          setFormError(`${draft.ip} is the network, gateway, or broadcast address and cannot be allocated.`);
          return false;
        }
        const usedByOtherAsset = ipUsedByOtherDevice(draft.ip, { deviceId: draft.deviceId || "", assetId: asset.id });
        if (usedByOtherAsset || seenIps.has(draft.ip)) {
          setFormError(`${draft.ip} is already used or duplicated in this asset.`);
          return false;
        }
        seenIps.add(draft.ip);
        const interfaceError = validateSecondaryDraftInterfaces(draft, seenIps, asset.id);
        if (interfaceError) {
          setFormError(interfaceError);
          return false;
        }
      }

      const tenancies = [...new Set(activeAssetDeviceDrafts.map((draft) => findNetwork(draft.networkId)?.tenant).filter(Boolean))];
      Object.assign(asset, {
        name,
        site,
        type: template?.asset || asset.type || "Asset",
        model: template?.model || asset.model || "",
        templateId: template?.id || "",
        tenancies,
        networkId: primaryNetwork.id,
        status: asset.status || "Active"
      });
      const draftDeviceIds = new Set(activeAssetDeviceDrafts.map((draft) => draft.deviceId).filter(Boolean));
      appState.devices = appState.devices.filter((device) => device.assetId !== asset.id || draftDeviceIds.has(device.id));
      activeAssetDeviceDrafts.forEach((draft) => {
        const network = findNetwork(draft.networkId);
        const deviceTemplate = findDeviceTemplate(draft.templateId);
        let device = draft.deviceId ? appState.devices.find((item) => item.id === draft.deviceId) : null;
        if (!device) {
          device = { id: uniqueRecordId("dev", `${name}-${draft.name}-${draft.ip || "no-ip"}`, appState.devices) };
          appState.devices.push(device);
        }
        Object.assign(device, {
          name: draft.name,
          equipment: deviceTemplate?.name || draft.equipment || "Unknown",
          model: draft.model || device.model || "",
          deviceTemplateId: deviceTemplate?.id || draft.templateId || "",
          assetId: asset.id,
          site,
          tenant: network?.tenant || draft.tenant || "",
          function: network?.function || draft.function || deviceTemplate?.name || "",
          ip: draft.ip,
          networkId: draft.networkId,
          imsi: draftRequiresImsi(draft) ? normaliseImsi(draft.imsi || "") : "",
          requiresImsi: Boolean(draft.requiresImsi || draftRequiresImsi(draft)),
          interfaces: serialiseDraftInterfaces(draft),
          vlan: network?.vlan || "",
          orphan: false,
          firmware: targetFirmwareForDevice({ model: draft.model || device.model || "", equipment: deviceTemplate?.name || draft.equipment || "Unknown" })
        });
      });
      selectedAssetId = asset.id;
      return commitState("Asset", `Updated ${name} with ${activeAssetDeviceDrafts.length} devices`, site);
    }

    function updateDeviceFromScope(deviceId, scope, reportError) {
      const device = appState.devices.find((item) => item.id === deviceId);
      if (!device) {
        reportError("Device could not be found.");
        return null;
      }
      const name = scopedFieldValue(scope, "name");
      const rawNetworkId = scopedFieldValue(scope, "networkId");
      const assetId = scopedFieldValue(scope, "assetId");
      const asset = findAsset(assetId);
      const selectedTemplateId = scopedFieldValue(scope, "deviceTemplateId");
      const template = findDeviceTemplate(selectedTemplateId)
        || appState.deviceTemplates.find((item) => item.name === scopedFieldValue(scope, "equipment"))
        || deviceTemplateForDevice(device);
      const equipment = template?.name || scopedFieldValue(scope, "equipment") || deviceTemplateForDevice(device)?.name || "Unknown";
      const model = scopedFieldValue(scope, "model");
      const rawIp = scopedFieldValue(scope, "ip");
      const usesInterfaceNetworking = templateUsesInterfaceNetworking(template);
      const interfaceValues = deviceInterfaceValuesFromScope(scope, device, template, rawIp, rawNetworkId);
      const primary = usesInterfaceNetworking ? primaryInterfaceAssignment(interfaceValues, rawNetworkId, rawIp) : null;
      const networkId = primary?.networkId || rawNetworkId;
      const network = primary?.network || findNetwork(networkId);
      const interfaceError = validateDeviceInterfaceValues(interfaceValues, { deviceId: device.id });
      const ip = primary?.ip || rawIp || "";
      const tenant = primary?.tenant || scopedFieldValue(scope, "tenant") || network?.tenant || device.tenant;
      const imsi = deviceImsiFromScope(scope, template, networkId);
      if (!name) {
        reportError("Device name is required.");
        return null;
      }
      if (interfaceError) {
        reportError(interfaceError);
        return null;
      }
      if (ip && !network) {
        reportError("Select a VLAN / CIDR subnet before assigning an IP.");
        return null;
      }
      if (ip && !isValidIp(ip)) {
        reportError("IP must be a valid IPv4 address.");
        return null;
      }
      if (ip && !ipInNetwork(ip, network)) {
        reportError("IP must sit inside the selected network.");
        return null;
      }
      const systemAddresses = network ? new Set([network.network, network.gateway, networkBroadcast(network)]) : new Set();
      const usedByOtherDevice = ip && ipUsedByOtherDevice(ip, { deviceId: device.id });
      if (ip && (systemAddresses.has(ip) || usedByOtherDevice)) {
        reportError("That IP is already used or unavailable.");
        return null;
      }
      Object.assign(device, {
        name,
        equipment,
        model,
        deviceTemplateId: template?.id || appState.deviceTemplates.find((item) => item.name === equipment)?.id || device.deviceTemplateId || "",
        assetId,
        site: asset?.site || network?.site || device.site,
        tenant,
        function: scopedFieldValue(scope, "function") || network?.function || device.function,
        ip,
        networkId,
        imsi,
        requiresImsi: Boolean(imsi || device.requiresImsi || deviceTemplateRequiresImsi(template)),
        interfaces: interfaceValues,
        vlan: network?.vlan || "",
        orphan: !assetId,
        firmware: targetFirmwareForDevice({ model, equipment })
      });
      return { device, name, ip, site: asset?.site || network?.site || device.site };
    }

    function updateDraftFromDeviceScope(draft, scope, reportError) {
      const name = scopedFieldValue(scope, "name");
      const rawNetworkId = scopedFieldValue(scope, "networkId");
      const selectedTemplateId = scopedFieldValue(scope, "deviceTemplateId");
      const template = findDeviceTemplate(selectedTemplateId)
        || appState.deviceTemplates.find((item) => item.name === scopedFieldValue(scope, "equipment"));
      const equipment = template?.name || scopedFieldValue(scope, "equipment") || draft.equipment || "Unknown";
      const model = scopedFieldValue(scope, "model");
      const rawIp = scopedFieldValue(scope, "ip");
      const usesInterfaceNetworking = templateUsesInterfaceNetworking(template);
      const interfaceValues = deviceInterfaceValuesFromScope(scope, { name }, template, rawIp, rawNetworkId);
      const primary = usesInterfaceNetworking ? primaryInterfaceAssignment(interfaceValues, rawNetworkId, rawIp) : null;
      const networkId = primary?.networkId || rawNetworkId;
      const network = primary?.network || findNetwork(networkId);
      const interfaceError = validateDeviceInterfaceValues(interfaceValues);
      const ip = primary?.ip || rawIp || "";
      const tenant = primary?.tenant || scopedFieldValue(scope, "tenant") || network?.tenant || draft.tenant || "";
      const imsi = deviceImsiFromScope(scope, template, networkId);
      if (!name) {
        reportError("Device name is required.");
        return null;
      }
      if (interfaceError) {
        reportError(interfaceError);
        return null;
      }
      if (ip && !network) {
        reportError("Select a VLAN / CIDR subnet before assigning an IP.");
        return null;
      }
      if (ip && !isValidIp(ip)) {
        reportError("IP must be a valid IPv4 address.");
        return null;
      }
      if (ip && !ipInNetwork(ip, network)) {
        reportError("IP must sit inside the selected network.");
        return null;
      }
      Object.assign(draft, {
        name,
        manualName: true,
        templateId: template?.id || selectedTemplateId || "",
        networkId,
        ip,
        equipment,
        model,
        tenant,
        imsi,
        requiresImsi: Boolean(imsi || draft.requiresImsi || deviceTemplateRequiresImsi(template)),
        function: scopedFieldValue(scope, "function") || network?.function || draft.function || "",
        interfaces: interfaceValues,
        firmware: targetFirmwareForDevice({ model, equipment })
      });
      syncPrimaryDraftInterface(draft);
      return { name, ip, site: network?.site || fieldValue("site") || defaultAssetSite() };
    }

    function editDeviceFromModal() {
      const result = updateDeviceFromScope(activeEditId, modalBody, setFormError);
      if (!result) return false;
      return commitState("Device", result.ip ? `Updated ${result.name} at ${result.ip}` : `Updated ${result.name} without IP`, result.site);
    }

    function saveNestedDeviceEditor() {
      const draft = activeAssetDeviceDrafts.find((item) => item.id === nestedDeviceDraftId);
      const nestedBody = document.getElementById("nested-device-editor-body");
      if (!draft || !nestedBody) return false;
      const result = draft.deviceId
        ? updateDeviceFromScope(draft.deviceId, nestedBody, (message) => setScopedFormError(nestedBody, message))
        : updateDraftFromDeviceScope(draft, nestedBody, (message) => setScopedFormError(nestedBody, message));
      if (!result) return false;
      if (draft.deviceId) {
        commitState("Device", result.ip ? `Updated ${result.name} at ${result.ip}` : `Updated ${result.name} without IP`, result.site);
        syncDraftFromDevice(draft.deviceId);
      }
      renderAssetDeviceBuilder();
      closeNestedDeviceEditor();
      return true;
    }

    function resolveAssetByValue(value) {
      const lookup = String(value || "").trim().toLowerCase();
      return appState.assets.find((asset) => asset.id.toLowerCase() === lookup || asset.name.toLowerCase() === lookup);
    }

    function resolveDeviceByValue(value) {
      const lookup = String(value || "").trim().toLowerCase();
      return appState.devices.find((device) => device.id.toLowerCase() === lookup || device.name.toLowerCase() === lookup);
    }

    function bulkEditAllocationsFromModal() {
      const row = selectedNetworkRow();
      const networkId = row?.dataset.id || selectedNetworkId;
      const network = findNetwork(networkId);
      const ips = selectedAllocationIps(row);
      if (!canUse("technologySpecialist") || !row || !network || !ips.length) {
        setFormError("Select one or more assignable IPs first.");
        return false;
      }
      const assetAction = fieldValue("assetAction") || "leave";
      const asset = resolveAssetByValue(fieldValue("asset"));
      if (assetAction === "set" && !asset) {
        setFormError("Select an asset before applying Set asset.");
        return false;
      }
      const deviceAction = fieldValue("deviceAction") || "leave";
      const deviceSource = resolveBulkAllocationDeviceSource(fieldValue("deviceSource"));
      const availableIps = ips.filter((ip) => !allocationDeviceForIp(ip));
      if ((availableIps.length || deviceAction === "rename") && !deviceSource) {
        setFormError("Select an orphaned device or device type.");
        return false;
      }
      if (deviceSource?.kind === "orphan" && ips.length > 1) {
        setFormError("Select one IP when assigning an orphaned device. Use a device type for multiple IPs.");
        return false;
      }

      const existingNames = new Set(appState.devices
        .filter((device) => !ips.includes(device.ip))
        .map((device) => device.name?.toLowerCase())
        .filter(Boolean));

      ips.forEach((ip) => {
        let device = allocationDeviceForIp(ip);
        const sourceTemplate = deviceSource?.kind === "template" ? deviceSource.template : null;
        const sourceOrphan = deviceSource?.kind === "orphan" ? deviceSource.device : null;
        const namingAsset = assetAction === "set" ? asset : findAsset(device?.assetId);
        const nextName = sourceTemplate
          ? deviceNameForTemplate(sourceTemplate, network, existingNames, namingAsset?.name || "", namingAsset?.site || network.site || row.dataset.site || "", ip)
          : "";
        if (sourceOrphan && (!device || deviceAction === "rename")) {
          if (device && device.id !== sourceOrphan.id) {
            Object.assign(device, {
              ip: "",
              networkId: "",
              vlan: "",
              orphan: !device.assetId
            });
          }
          device = sourceOrphan;
        }
        if (!device) {
          device = {
            id: uniqueRecordId("dev", `${nextName}-${ip}`, appState.devices),
            name: nextName,
            equipment: sourceTemplate?.name || "Unknown",
            deviceTemplateId: sourceTemplate?.id || "",
            assetId: "",
            site: network.site || row.dataset.site || "",
            tenant: network.tenant || "",
            function: network.function || sourceTemplate?.name || "",
            ip: "",
            networkId: "",
            vlan: network.vlan || "",
            orphan: true,
            firmware: sourceTemplate ? targetFirmwareForDevice({ model: "", equipment: sourceTemplate.name }) : "Undefined"
          };
          appState.devices.push(device);
        } else if (sourceTemplate && deviceAction === "rename") {
          applyTemplateToAllocationDevice(device, sourceTemplate, network, nextName);
        }

        applyAllocationAssetAction(device, assetAction, asset, network);
        const linkedAsset = findAsset(device.assetId);
        Object.assign(device, {
          site: linkedAsset?.site || network.site || device.site || row.dataset.site || "",
          tenant: network.tenant || device.tenant || "",
          function: network.function || device.function || "",
          ip,
          networkId,
          vlan: network.vlan || "",
          orphan: !device.assetId
        });
      });

      selectedBulkAllocationIps.clear();
      return commitState("IPAM", `Updated ${ips.length} selected IP allocation${ips.length === 1 ? "" : "s"}`, network.site || row.dataset.site || "");
    }

    function openBulkUnassignAllocations() {
      if (!canUse("technologySpecialist")) return;
      const row = selectedNetworkRow();
      const ips = selectedAllocationIps(row);
      const usedIps = ips.filter((ip) => allocationDeviceForIp(ip));
      if (!usedIps.length) {
        alert("Select at least one assigned IP to unassign.");
        return;
      }
      activeModalKind = "bulk-unassign-allocations";
      activeEditId = "";
      modalShell.classList.remove("asset-builder-modal", "wide-modal", "workspace-modal");
      modalTitle.textContent = `Unassign ${usedIps.length} selected IP${usedIps.length === 1 ? "" : "s"}`;
      modalBody.innerHTML = `
        <div class="detail-grid">
          ${detailItem("Selected subnet", selectedSubnetLabel(row))}
          ${detailItem("Assigned IPs", String(usedIps.length))}
        </div>
        <p>Unassigning keeps the linked devices in RAPTOR without IP addresses until they are reallocated, edited, or deleted.</p>`;
      modalConfirm.hidden = false;
      modalConfirm.textContent = "UNASSIGN";
      modalCancel.textContent = "Cancel";
      modalBackdrop.classList.add("open");
      modalBackdrop.setAttribute("aria-hidden", "false");
    }

    function bulkUnassignAllocationsFromModal() {
      const row = selectedNetworkRow();
      const ips = selectedAllocationIps(row);
      const devices = ips.map((ip) => allocationDeviceForIp(ip)).filter(Boolean);
      if (!canUse("technologySpecialist") || !devices.length) {
        setFormError("No selected IPs are currently assigned.");
        return false;
      }
      devices.forEach((device) => {
        device.ip = "";
      });
      selectedBulkAllocationIps.clear();
      return commitState("IPAM", `Unassigned ${devices.length} selected IP address${devices.length === 1 ? "" : "es"}`, devices[0]?.site || selectedNetworkRow()?.dataset.site || "");
    }

    function applySingleIpAllocation({ networkId, ip, assetId = "", deviceId = "", deviceName = "", siteFallback = "" }) {
      const network = findNetwork(networkId);
      const asset = assetId ? findAsset(assetId) : null;
      let device = deviceId ? appState.devices.find((item) => item.id === deviceId) : null;
      const deviceIsExisting = Boolean(device);
      if (!device) {
        device = {
          id: uniqueRecordId("dev", `${deviceName}-${ip}`, appState.devices),
          name: deviceName,
          equipment: "Unknown",
          assetId: asset?.id || "",
          site: asset?.site || network?.site || siteFallback || "",
          tenant: network?.tenant || fieldValue("tenant") || "",
          function: network?.function || "",
          ip: "",
          networkId: "",
          vlan: "",
          orphan: !asset
        };
        appState.devices.push(device);
      }
      const assignedAssetId = deviceIsExisting ? (device.assetId || "") : (asset?.id || "");
      const assignedAsset = findAsset(assignedAssetId);
      Object.assign(device, {
        assetId: assignedAssetId,
        site: assignedAsset?.site || network?.site || device.site || "",
        tenant: network?.tenant || device.tenant || "",
        function: network?.function || device.function || "",
        ip,
        networkId,
        vlan: network?.vlan || "",
        orphan: !assignedAssetId
      });
      if (asset) {
        if (!asset.networkId) asset.networkId = networkId;
        asset.status = "Active";
        asset.tenancies = [...new Set([...(asset.tenancies || []), network?.tenant].filter(Boolean))];
      }
      return commitState("IPAM", `Allocated ${ip} to ${device.name}`, network?.site || siteFallback || "");
    }

    function assignIpFromModal() {
      const row = selectedNetworkRow();
      const networkId = row?.dataset.id || selectedNetworkId;
      const ip = fieldValue("ip") || activeModalRange;
      if (!networkId || !ip) {
        setFormError("Select a subnet and IP to allocate.");
        return false;
      }
      if (!isValidIp(ip)) {
        setFormError("IP must be a valid IPv4 address.");
        return false;
      }
      if (row && !ipInSubnet(ip, row)) {
        setFormError("IP must sit inside the selected subnet.");
        return false;
      }
      if (currentAddressRecords()[ip] || (row && systemAddressRecord(ip, row))) {
        setFormError("That IP is already used or unavailable.");
        return false;
      }
      const network = findNetwork(networkId);
      const selectedAssetValue = fieldValue("asset");
      const selectedDeviceValue = fieldValue("device");
      const asset = resolveAssetByValue(selectedAssetValue);
      let device = resolveDeviceByValue(selectedDeviceValue);
      const deviceIsExisting = Boolean(device);
      const deviceName = selectedDeviceValue || (asset ? `${asset.name} endpoint` : "");
      if (!asset && !device && !deviceName) {
        setFormError("Allocate the IP to an existing asset, existing device, or typed device name.");
        return false;
      }
      if (asset && deviceIsExisting && device.assetId !== asset.id) {
        setFormError("Select a device already linked to the selected asset, or clear the Asset field before assigning this existing device.");
        return false;
      }
      const allocationDraft = {
        networkId,
        ip,
        assetId: asset?.id || "",
        deviceId: device?.id || "",
        deviceName,
        siteFallback: row?.dataset.site || ""
      };
      if (deviceIsExisting && device.ip && device.ip !== ip) {
        confirmIpReallocation(device, ip, () => applySingleIpAllocation(allocationDraft));
        return false;
      }
      return applySingleIpAllocation(allocationDraft);
    }

    function unassignIpFromModal() {
      const ip = activeModalRange || fieldValue("ip");
      const device = appState.devices.find((item) => item.ip === ip);
      if (!device) {
        setFormError("No device is currently using this IP.");
        return false;
      }
      device.ip = "";
      return commitState("IPAM", `Unassigned ${ip} from ${device.name}`, device.site);
    }

    function deleteSite(id) {
      const site = appState.sites.find((item) => item.id === id);
      if (!site) return;
      const inUse = appState.networks.some((network) => network.site === site.name)
        || appState.assets.some((asset) => asset.site === site.name)
        || appState.devices.some((device) => device.site === site.name);
      if (inUse) {
        alert("This site is still used by networks, assets, or devices. Reassign those records before deleting it.");
        return;
      }
      confirmDelete(`Are you sure you want to delete site ${site.name}?`, () => {
        appState.sites = appState.sites.filter((item) => item.id !== id);
        if (roleHasAllSites() && globalSiteFilter.value === site.name) globalSiteFilter.value = "";
        commitState("Manage", `Deleted ${site.name} site`, "All Sites");
      });
    }

    function deleteTenant(id) {
      const tenant = appState.tenants.find((item) => item.id === id);
      if (!tenant) return;
      if (appState.networks.some((network) => network.tenant === tenant.name)) {
        alert("This tenant is still used by one or more networks. Reassign those networks before deleting it.");
        return;
      }
      confirmDelete(`Are you sure you want to delete tenant ${tenant.name}?`, () => {
        appState.tenants = appState.tenants.filter((item) => item.id !== id);
        appState.assets.forEach((asset) => {
          asset.tenancies = (asset.tenancies || []).filter((name) => name !== tenant.name);
        });
        commitState("Manage", `Deleted ${tenant.name} tenant`, "All Sites");
      });
    }

    function deleteVrf(name) {
      const affected = appState.networks.filter((network) => network.vrf === name);
      confirmDelete(`Are you sure you want to delete VRF ${name}?`, () => {
        affected.forEach((network) => {
          network.vrf = "";
        });
        appState.vrfs = appState.vrfs.filter((vrf) => vrf.name !== name);
        commitState("Manage", `Deleted ${name} VRF${affected.length ? ` with ${affected.length} linked network violation(s)` : ""}`, affected[0]?.site || "All Sites");
      });
    }

    function deleteNetwork(id) {
      const network = findNetwork(id);
      if (!network) return;
      const affectedDevices = appState.devices.filter((device) => device.networkId === id);
      const affectedAssets = appState.assets.filter((asset) => asset.networkId === id);
      confirmDelete(`Are you sure you want to delete network ${network.network}${network.subnet}?`, () => {
        affectedDevices.forEach((device) => {
          device.ip = "";
          device.networkId = "";
          device.vlan = "";
        });
        affectedAssets.forEach((asset) => {
          asset.networkId = "";
          asset.status = "Partial";
        });
        appState.networks = appState.networks.filter((item) => item.id !== id);
        if (selectedNetworkId === id) selectedNetworkId = firstAllowedNetworkId();
        commitState("Manage", `Deleted ${network.network}${network.subnet}${affectedDevices.length ? ` and unassigned ${affectedDevices.length} device IP(s)` : ""}`, network.site);
      });
    }

    function deleteAsset(id) {
      const asset = findAsset(id);
      if (!asset) return;
      const linkedDevices = appState.devices.filter((device) => device.assetId === id);
      const suffix = linkedDevices.length ? ` and release ${linkedDevices.length} linked device allocation(s)` : "";
      confirmDelete(`Are you sure you want to delete asset ${asset.name}${suffix}?`, () => {
        appState.devices = appState.devices.filter((device) => device.assetId !== id);
        appState.assets = appState.assets.filter((item) => item.id !== id);
        if (selectedAssetId === id) selectedAssetId = firstAllowedAssetId();
        commitState("Asset", `Deleted ${asset.name}${linkedDevices.length ? ` and released ${linkedDevices.length} device allocation(s)` : ""}`, asset.site);
      });
    }

    function deleteDevice(id) {
      const device = appState.devices.find((item) => item.id === id);
      if (!device) return;
      const asset = findAsset(device.assetId);
      const oldIp = device.ip;
      confirmDelete(`Are you sure you want to delete device ${device.name}?`, () => {
        appState.devices = appState.devices.filter((item) => item.id !== id);
        commitState("Device", `Deleted ${device.name}${oldIp ? ` and released ${oldIp}` : ""}${asset ? ` from ${asset.name}` : ""}`, device.site);
      });
    }

    function deleteAssetTemplate(id) {
      const template = appState.assetTemplates.find((item) => item.id === id);
      if (!template) return;
      confirmDelete(`Are you sure you want to delete asset template ${template.asset} ${template.model}?`, () => {
        appState.assetTemplates = appState.assetTemplates.filter((item) => item.id !== id);
        commitState("Manage", `Deleted ${template.asset} ${template.model} asset template`, "All Sites");
      });
    }

    function deleteDeviceTemplate(id) {
      const template = appState.deviceTemplates.find((item) => item.id === id);
      if (!template) return;
      confirmDelete(`Are you sure you want to delete device template ${template.name}?`, () => {
        appState.deviceTemplates = appState.deviceTemplates.filter((item) => item.id !== id);
        commitState("Manage", `Deleted ${template.name} device template`, "All Sites");
      });
    }

    function deleteFirmwareTarget(id) {
      const target = appState.firmwareTargets.find((item) => item.id === id);
      if (!target) return;
      const model = firmwareTargetModel(target);
      confirmDelete(`Are you sure you want to delete firmware target for ${model}?`, () => {
        appState.firmwareTargets = appState.firmwareTargets.filter((item) => item.id !== id);
        commitState("Manage", `Deleted ${model} firmware target`, "All Sites");
      });
    }

    function refreshFilterOptions() {
      const sites = siteNames();
      const previousGlobalSite = globalSiteFilter.value;
      if (roleHasAllSites()) {
        globalSiteFilter.innerHTML = `<option value="">All Sites</option>${optionHtml(sites, previousGlobalSite)}`;
        globalSiteFilter.value = sites.includes(previousGlobalSite) ? previousGlobalSite : "";
      } else {
        const scopedSite = defaultScopedSite();
        globalSiteFilter.innerHTML = optionHtml([scopedSite], scopedSite);
        globalSiteFilter.value = scopedSite;
      }

      refreshAllTenancyFilterOptions();
      const ipamAsset = document.getElementById("ipam-asset");
      const ipamAssetInput = document.getElementById("ipam-asset-search");
      const ipamAssetOptions = document.getElementById("ipam-asset-options");
      const previousAsset = ipamAsset?.value || ipamAssetInput?.value || "";
      const scopedAssets = sortedByLabel(filterByAllowedSite(appState.assets));
      if (ipamAssetOptions) {
        ipamAssetOptions.innerHTML = filterComboOptionsHtml(scopedAssets.map((asset) => asset.name), "No matching assets");
      }
      if (ipamAsset) ipamAsset.value = previousAsset;
      if (ipamAssetInput) {
        ipamAssetInput.value = "";
        syncFilterComboDisplay(ipamAssetInput.closest("[data-filter-combo]"));
      }
      const ipamDevice = document.getElementById("ipam-device");
      const ipamDeviceInput = document.getElementById("ipam-device-search");
      const ipamDeviceOptions = document.getElementById("ipam-device-options");
      const previousDevice = ipamDevice?.value || ipamDeviceInput?.value || "";
      const deviceTypes = sortedUniqueValues(filterByAllowedSite(appState.devices).map((device) => device.equipment));
      if (ipamDeviceOptions) {
        ipamDeviceOptions.innerHTML = filterComboOptionsHtml(deviceTypes, "No matching devices");
      }
      if (ipamDevice) ipamDevice.value = previousDevice;
      if (ipamDeviceInput) {
        ipamDeviceInput.value = "";
        syncFilterComboDisplay(ipamDeviceInput.closest("[data-filter-combo]"));
      }
      const assetType = document.getElementById("asset-type");
      const previousType = assetType.value;
      const assetTypes = assetInventoryTypeOptions();
      assetType.innerHTML = `<option value="">All types</option>${optionHtml(assetTypes)}`;
      assetType.value = assetTypes.includes(previousType) ? previousType : "";
      const assetStatus = document.getElementById("asset-status");
      if (assetStatus) {
        const previousStatus = assetStatus.value;
        const statusOptions = ["Valid", "Violation"];
        assetStatus.innerHTML = `<option value="">All</option>${optionHtml(statusOptions)}`;
        assetStatus.value = statusOptions.includes(previousStatus) ? previousStatus : "";
      }

      const deviceType = document.getElementById("device-type");
      if (deviceType) {
        const previousType = deviceType.value;
        const deviceTemplateNames = sortedUniqueValues(filterByAllowedSite(appState.devices).map((device) => deviceTypeDisplay(device)));
        deviceType.innerHTML = `<option value="">Device Type</option>${optionHtml(deviceTemplateNames)}`;
        deviceType.value = deviceTemplateNames.includes(previousType) ? previousType : "";
      }
      const deviceStatus = document.getElementById("device-status");
      if (deviceStatus) {
        const previousStatus = deviceStatus.value;
        const statusOptions = ["Valid", "Violation"];
        deviceStatus.innerHTML = `<option value="">All</option>${optionHtml(statusOptions)}`;
        deviceStatus.value = statusOptions.includes(previousStatus) ? previousStatus : "";
      }

      const deviceModelOptionsPanel = document.getElementById("device-model-options");
      const deviceModel = document.getElementById("device-model");
      const deviceModelInput = document.getElementById("device-model-search");
      const previousDeviceModel = deviceModel?.value || deviceModelInput?.value || "";
      const deviceModels = sortedUniqueValues(filterByAllowedSite(appState.devices).map(deviceModelValue).filter(Boolean));
      if (deviceModelOptionsPanel) {
        deviceModelOptionsPanel.innerHTML = filterComboOptionsHtml(deviceModels, "No matching models");
      }
      if (deviceModel) deviceModel.value = previousDeviceModel;
      if (deviceModelInput) {
        deviceModelInput.value = "";
        syncFilterComboDisplay(deviceModelInput.closest("[data-filter-combo]"));
      }

      const deviceImsiOptionsPanel = document.getElementById("device-imsi-options");
      const deviceImsi = document.getElementById("device-imsi");
      const deviceImsiInput = document.getElementById("device-imsi-search");
      const previousDeviceImsi = deviceImsi?.value || deviceImsiInput?.value || "";
      const deviceImsis = sortedUniqueValues(filterByAllowedSite(appState.devices).map((device) => normaliseImsi(device.imsi || "")).filter(Boolean));
      if (deviceImsiOptionsPanel) {
        deviceImsiOptionsPanel.innerHTML = filterComboOptionsHtml(deviceImsis, "No matching IMSIs");
      }
      if (deviceImsi) deviceImsi.value = previousDeviceImsi;
      if (deviceImsiInput) {
        deviceImsiInput.value = "";
        syncFilterComboDisplay(deviceImsiInput.closest("[data-filter-combo]"));
      }

      const manageNetworkVrfOptions = document.getElementById("manage-network-vrf-options");
      if (manageNetworkVrfOptions) {
        manageNetworkVrfOptions.innerHTML = optionHtml(vrfOptionValues());
      }

      const deviceAssetOptions = document.getElementById("device-asset-options");
      const deviceAsset = document.getElementById("device-asset");
      const deviceAssetInput = document.getElementById("device-asset-search");
      const previousDeviceAsset = deviceAsset?.value || deviceAssetInput?.value || "";
      if (deviceAssetOptions) {
        deviceAssetOptions.innerHTML = filterComboOptionsHtml(sortedByLabel(filterByAllowedSite(appState.assets)).map((asset) => asset.name), "No matching assets");
      }
      if (deviceAsset) deviceAsset.value = previousDeviceAsset;
      if (deviceAssetInput) {
        deviceAssetInput.value = "";
        syncFilterComboDisplay(deviceAssetInput.closest("[data-filter-combo]"));
      }
      syncGlobalSiteFilterForRole();
    }

    function renderAll() {
      appState.rbac = normaliseRbac(appState.rbac);
      refreshRoleSelectorOptions();
      applyInitialTestingScopeDefaults();
      syncGlobalSiteFilterForRole();
      refreshFilterOptions();
      updateNetworkInventoryTitle();
      renderHome();
      renderNetworkRows();
      renderManageSites();
      renderTenants();
      renderVrfs();
      renderManageNetworks();
      renderManageAssets();
      renderManageDevices();
      renderManageFirmware();
      renderManageRoles();
      filterManagedTables();
      renderAssets();
      renderDevices();
      renderChangeLog();
      filterIpam();
      renderAllocation(selectedNetworkRow());
      applyRoleAccess();
      enhanceSearchableSelects();
    }

    function updateManageActions(target) {
      document.getElementById("manage-admin-actions").hidden = target !== "networks" || !canUse("technologySpecialist");
      document.querySelectorAll("[data-action-for]").forEach((button) => {
        const roleOk = canUse(button.dataset.minRole || "technologyTechnician");
        button.hidden = button.dataset.actionFor !== target || !roleOk;
      });
      renderBulkActions();
    }

    function firstAllowedManageTab() {
      return Object.keys(manageTabRoles).find((tab) => canUse(manageTabRoles[tab])) || "";
    }

    function selectManageTab(target = firstAllowedManageTab()) {
      const safeTarget = canUse(manageTabRoles[target]) ? target : firstAllowedManageTab();
      const sectionTitle = document.getElementById("manage-section-title");
      if (sectionTitle) sectionTitle.textContent = manageTabTitles[safeTarget] || "";
      document.querySelectorAll("[data-manage-tab]").forEach((button) => {
        button.classList.toggle("active", button.dataset.manageTab === safeTarget);
      });
      document.querySelectorAll(".manage-tab").forEach((tab) => {
        tab.hidden = tab.id !== `manage-${safeTarget}`;
      });
      updateManageActions(safeTarget);
    }

    function applyRoleAccess() {
      const roleId = currentRoleId();
      document.body.dataset.role = roleId;
      document.querySelectorAll("[data-min-role-nav]").forEach((button) => {
        const minRole = button.dataset.minRoleNav || "technologyTechnician";
        const allowed = canUse(minRole);
        button.hidden = !allowed;
        button.disabled = !allowed;
        button.title = allowed ? "" : `${roleLabel(minRole)} access required`;
      });
      document.querySelectorAll("[data-manage-tab]").forEach((button) => {
        const minRole = manageTabRoles[button.dataset.manageTab] || "technologyTechnician";
        const allowed = canUse(minRole);
        button.hidden = !allowed;
        button.disabled = !allowed;
        button.title = allowed ? "" : `${roleLabel(minRole)} access required`;
      });
      const activeView = document.querySelector(".view.active")?.id?.replace("view-", "") || "home";
      if (!canAccessView(activeView)) showView("home");
      const activeTab = document.querySelector("[data-manage-tab].active")?.dataset.manageTab || firstAllowedManageTab();
      selectManageTab(activeTab);
      applyActionButtonAccess();
      renderBulkActions();
      renderHelpMenu();
    }

    document.querySelectorAll("[data-manage-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        selectManageTab(button.dataset.manageTab);
      });
    });

    mockAuthRole?.addEventListener("change", () => {
      updateMockAuthNote();
      hideMockAuthAdminPrompt();
    });
    mockAuthForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      auth.loginMock(mockAuthSite?.value || "Northstar Mine", mockAuthRole?.value || mockAuthRoles.READ_ONLY);
      syncAuthGate({ render: true });
      showView(currentRoleId() === "readOnly" ? "ipam" : "home");
      await hydrateRepositoryScopeForCurrentAuth({ persist: true });
    });
    mockAuthSuperAdmin?.addEventListener("click", showMockAuthAdminPrompt);
    mockAuthAdminCancel?.addEventListener("click", hideMockAuthAdminPrompt);
    mockAuthAdminConfirm?.addEventListener("click", submitMockAuthAdminPrompt);
    sessionEndedPlease?.addEventListener("click", returnToMockAuthLanding);
    mockAuthAdminPassword?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submitMockAuthAdminPrompt();
      }
      if (event.key === "Escape") hideMockAuthAdminPrompt();
    });
    switchUserLevel?.addEventListener("click", () => {
      closeModal();
      closeMagicWordTerminalModal();
      auth.logout();
      initialTestingScopeApplied = false;
      syncAuthGate();
    });
    window.addEventListener("popstate", () => {
      if (isSessionEndedRoute()) {
        showSessionEndedScreen({ push: false });
        return;
      }
      hideSessionEndedScreen();
      syncAuthGate({ render: auth.isAuthenticated });
    });
    document.getElementById("download-ipam-template")?.addEventListener("click", downloadIpamTemplate);
    document.getElementById("export-ipam-csv")?.addEventListener("click", exportIpamCsv);
    document.getElementById("save-data")?.addEventListener("click", exportPrototypeData);
    document.getElementById("load-data")?.addEventListener("click", () => {
      resetDevEnvironment();
    });
    document.getElementById("import-data")?.addEventListener("click", () => {
      importLocalData();
    });
    document.getElementById("import-data-file")?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (file) importPrototypeData(file);
      event.target.value = "";
    });

    if (isSessionEndedRoute()) {
      showSessionEndedScreen({ push: false });
    } else {
      syncAuthGate();
    }
    try {
      loadRepositoryDataOnStartup();
    } catch (error) {
      window.__raptorStartupError = error?.message || String(error);
      console.error(error);
      setDataStatus("Could not load RAPTOR IPAM data from repository.");
    }
