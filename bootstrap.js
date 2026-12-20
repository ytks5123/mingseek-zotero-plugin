/* Zotero 7 / 8 / 9 / 10 / 11 Bootstrap Entry Point for MingSeek Plugin */
var chromeHandle = null;
var registeredPrefPaneID = null;

function install(data, reason) {}
function uninstall(data, reason) {}

async function startup({ id, version, resourceURI, rootURI }, reason) {
  try {
    await Zotero.initializationPromise;

    if (!rootURI) {
      rootURI = resourceURI.spec;
    }

    var aomStartup = Components.classes[
      "@mozilla.org/addons/addon-manager-startup;1"
    ].getService(Components.interfaces.amIAddonManagerStartup);
    var manifestURI = Services.io.newURI(rootURI + "manifest.json");
    chromeHandle = aomStartup.registerChrome(manifestURI, [
      ["content", "mingseek", rootURI + "content/"],
    ]);

    const ctx = { rootURI, Services };
    ctx._globalThis = ctx;

    Services.scriptloader.loadSubScript(rootURI + "content/copilot.js", ctx);
    Services.scriptloader.loadSubScript(rootURI + "content/api.js", ctx);
    Services.scriptloader.loadSubScript(rootURI + "content/mingseek.js", ctx);

    const prefPaneID = "zotero-prefpane-mingseek";
    Zotero.MingSeek = new ctx.MingSeekPlugin({
      id,
      version,
      rootURI,
      prefPaneID,
      apiModule: ctx.MingSeekApi,
      copilotModule: ctx.MingSeekCopilot,
    });

    if (Zotero.PreferencePanes && typeof Zotero.PreferencePanes.register === "function") {
      // Remove any stale pane left over from a prior hot-reload or interrupted uninstall
      if (Array.isArray(Zotero.PreferencePanes.pluginPanes) && typeof Zotero.PreferencePanes.unregister === "function") {
        const staleIds = Zotero.PreferencePanes.pluginPanes
          .filter((p) => p && (p.pluginID === id || p.id === prefPaneID))
          .map((p) => p.id);
        for (const staleId of staleIds) {
          try {
            Zotero.PreferencePanes.unregister(staleId);
          } catch {}
        }
      }
      registeredPrefPaneID = await Zotero.PreferencePanes.register({
        id: prefPaneID,
        pluginID: id,
        src: rootURI + "content/preferences.xhtml",
        label: "明识翻译",
        image: "chrome://mingseek/content/icons/icon.svg",
      });
      Zotero.MingSeek.prefPaneID = registeredPrefPaneID || prefPaneID;
    }

    Zotero.MingSeek.startup();
    Zotero.debug(`[MingSeek] v${version} started successfully`);
  } catch (err) {
    if (typeof Zotero !== "undefined" && typeof Zotero.logError === "function") {
      Zotero.logError(err);
    }
    throw err;
  }
}

function onMainWindowLoad({ window }, reason) {
  try {
    if (window && window.MozXULElement && typeof window.MozXULElement.insertFTLIfNeeded === "function") {
      window.MozXULElement.insertFTLIfNeeded("mingseek.ftl");
    }
  } catch {}
  if (Zotero.MingSeek) {
    Zotero.MingSeek.attachToWindow(window);
  }
}

function onMainWindowUnload({ window }, reason) {
  if (Zotero.MingSeek) {
    Zotero.MingSeek.detachFromWindow(window);
  }
}

function shutdown({ id, version, resourceURI, rootURI }, reason) {
  if (typeof APP_SHUTDOWN !== "undefined" && reason === APP_SHUTDOWN) {
    return;
  }
  if (!rootURI && resourceURI) {
    rootURI = resourceURI.spec;
  }
  if (typeof Zotero === "undefined") {
    Zotero = Components.classes["@zotero.org/Zotero;1"].getService(
      Components.interfaces.nsISupports
    ).wrappedJSObject;
  }
  if (registeredPrefPaneID && Zotero.PreferencePanes && typeof Zotero.PreferencePanes.unregister === "function") {
    try {
      Zotero.PreferencePanes.unregister(registeredPrefPaneID);
    } catch {
      // ignore on shutdown
    }
    registeredPrefPaneID = null;
  }
  if (Zotero.MingSeek) {
    Zotero.MingSeek.shutdown();
    delete Zotero.MingSeek;
  }
  if (rootURI && typeof Cu !== "undefined" && typeof Cu.unload === "function") {
    try { Cu.unload(rootURI + "content/mingseek.js"); } catch {}
    try { Cu.unload(rootURI + "content/api.js"); } catch {}
    try { Cu.unload(rootURI + "content/copilot.js"); } catch {}
  }
  if (chromeHandle) {
    chromeHandle.destruct();
    chromeHandle = null;
  }
}
