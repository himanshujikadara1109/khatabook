import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  auth: {
    login: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
    changePassword: (userId, newPassword) => ipcRenderer.invoke('auth:change-password', { userId, newPassword }),
    getUsers: () => ipcRenderer.invoke('auth:get-users'),
    addUser: (username, password, role) => ipcRenderer.invoke('auth:add-user', { username, password, role }),
    deleteUser: (id) => ipcRenderer.invoke('auth:delete-user', id)
  },
  customer: {
    getAll: () => ipcRenderer.invoke('customer:get-all'),
    add: (customer) => ipcRenderer.invoke('customer:add', customer),
    addMany: (customers) => ipcRenderer.invoke('customer:add-many', customers),
    update: (id, customer) => ipcRenderer.invoke('customer:update', { id, customer }),
    delete: (id) => ipcRenderer.invoke('customer:delete', id)
  },
  ledger: {
    getByCustomer: (customerId) => ipcRenderer.invoke('ledger:get-by-customer', customerId),
    add: (entry) => ipcRenderer.invoke('ledger:add', entry),
    addMany: (entries) => ipcRenderer.invoke('ledger:add-many', entries),
    delete: (id) => ipcRenderer.invoke('ledger:delete', id)
  },
  cash: {
    getAll: () => ipcRenderer.invoke('cash:get-all'),
    add: (entry) => ipcRenderer.invoke('cash:add', entry),
    addMany: (entries) => ipcRenderer.invoke('cash:add-many', entries),
    delete: (id) => ipcRenderer.invoke('cash:delete', id),
    update: (id, entry) => ipcRenderer.invoke('cash:update', { id, entry })
  },
  bank: {
    getAll: () => ipcRenderer.invoke('bank:get-all'),
    add: (entry) => ipcRenderer.invoke('bank:add', entry),
    addMany: (entries) => ipcRenderer.invoke('bank:add-many', entries),
    updateStatus: (id, status) => ipcRenderer.invoke('bank:update-status', { id, status }),
    delete: (id) => ipcRenderer.invoke('bank:delete', id),
    update: (id, entry) => ipcRenderer.invoke('bank:update', { id, entry })
  },
  settings: {
    getAll: () => ipcRenderer.invoke('settings:get-all'),
    set: (key, value) => ipcRenderer.invoke('settings:set', { key, value }),
    setMany: (settingsObj) => ipcRenderer.invoke('settings:set-many', settingsObj)
  },
  dashboard: {
    getSummary: () => ipcRenderer.invoke('dashboard:get-summary'),
    getCharts: () => ipcRenderer.invoke('dashboard:get-charts')
  },
  backup: {
    createAuto: () => ipcRenderer.invoke('backup:create-auto'),
    manualSave: () => ipcRenderer.invoke('backup:manual-save'),
    manualRestore: () => ipcRenderer.invoke('backup:manual-restore'),
    getList: () => ipcRenderer.invoke('backup:get-list')
  },
  reports: {
    getDaily: () => ipcRenderer.invoke('reports:get-daily'),
    getMonthly: () => ipcRenderer.invoke('reports:get-monthly'),
    getYearly: () => ipcRenderer.invoke('reports:get-yearly')
  },
  search: {
    global: (query) => ipcRenderer.invoke('search:global', query),
    transliterate: (text) => ipcRenderer.invoke('search:transliterate', text)
  },
  excel: {
    exportData: (type, data, title) => ipcRenderer.invoke('excel:export', { type, data, title }),
    importData: (type) => ipcRenderer.invoke('excel:import', { type })
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.api = api
}
