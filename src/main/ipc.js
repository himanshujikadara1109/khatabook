import { ipcMain, dialog } from 'electron'
import { join } from 'path'
import { app } from 'electron'
import fs from 'fs'
import {
  initDatabase,
  userDb,
  customerDb,
  ledgerDb,
  cashBookDb,
  bankBookDb,
  settingsDb,
  dashboardDb,
  reportsDb,
  searchDb
} from './db'
import { excelService } from './excel'

export function setupIpcHandlers() {
  // Initialize SQLite Database
  initDatabase()

  // --- Auth Handlers ---
  ipcMain.handle('auth:login', async (_, { username, password }) => {
    return userDb.authenticate(username, password)
  })

  ipcMain.handle('auth:change-password', async (_, { userId, newPassword }) => {
    return userDb.updatePassword(userId, newPassword)
  })

  ipcMain.handle('auth:get-users', async () => {
    return userDb.getUsers()
  })

  ipcMain.handle('auth:add-user', async (_, { username, password, role }) => {
    return userDb.addUser(username, password, role)
  })

  ipcMain.handle('auth:delete-user', async (_, id) => {
    return userDb.deleteUser(id)
  })

  // --- Customer Handlers ---
  ipcMain.handle('customer:get-all', async () => {
    return customerDb.getAll()
  })

  ipcMain.handle('customer:add', async (_, customer) => {
    return customerDb.add(customer)
  })

  ipcMain.handle('customer:update', async (_, { id, customer }) => {
    return customerDb.update(id, customer)
  })

  ipcMain.handle('customer:delete', async (_, id) => {
    return customerDb.delete(id)
  })

  // --- Ledger Handlers ---
  ipcMain.handle('ledger:get-by-customer', async (_, customerId) => {
    return ledgerDb.getByCustomer(customerId)
  })

  ipcMain.handle('ledger:add', async (_, entry) => {
    return ledgerDb.add(entry)
  })

  ipcMain.handle('ledger:delete', async (_, id) => {
    return ledgerDb.delete(id)
  })

  // --- Cash Book Handlers ---
  ipcMain.handle('cash:get-all', async () => {
    return cashBookDb.getAll()
  })

  ipcMain.handle('cash:add', async (_, entry) => {
    return cashBookDb.add(entry)
  })

  ipcMain.handle('cash:delete', async (_, id) => {
    return cashBookDb.delete(id)
  })

  ipcMain.handle('cash:update', async (_, { id, entry }) => {
    return cashBookDb.update(id, entry)
  })

  // --- Bank Book Handlers ---
  ipcMain.handle('bank:get-all', async () => {
    return bankBookDb.getAll()
  })

  ipcMain.handle('bank:add', async (_, entry) => {
    return bankBookDb.add(entry)
  })

  ipcMain.handle('bank:update-status', async (_, { id, status }) => {
    return bankBookDb.updateStatus(id, status)
  })

  ipcMain.handle('bank:delete', async (_, id) => {
    return bankBookDb.delete(id)
  })

  ipcMain.handle('bank:update', async (_, { id, entry }) => {
    return bankBookDb.update(id, entry)
  })

  // --- Settings Handlers ---
  ipcMain.handle('settings:get-all', async () => {
    return settingsDb.getAll()
  })

  ipcMain.handle('settings:set', async (_, { key, value }) => {
    return settingsDb.set(key, value)
  })

  ipcMain.handle('settings:set-many', async (_, settingsObj) => {
    return settingsDb.setMany(settingsObj)
  })

  // --- Dashboard Handlers ---
  ipcMain.handle('dashboard:get-summary', async () => {
    return dashboardDb.getSummary()
  })

  ipcMain.handle('dashboard:get-charts', async () => {
    return dashboardDb.getMonthlyCharts()
  })

  // --- Backup & Restore Handlers ---
  ipcMain.handle('backup:create-auto', async () => {
    try {
      const userDataPath = app.getPath('userData')
      const dbPath = join(userDataPath, 'database.db')
      const backupsDir = join(userDataPath, 'backups')
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const backupPath = join(backupsDir, `auto_backup_${timestamp}.db`)
      
      fs.copyFileSync(dbPath, backupPath)
      return { success: true, path: backupPath }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('backup:manual-save', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const { filePath } = await dialog.showSaveDialog(window, {
      title: 'Save Database Backup',
      defaultPath: join(app.getPath('downloads'), 'diamond_accounts_backup.db'),
      filters: [{ name: 'SQLite Database', extensions: ['db'] }]
    })

    if (!filePath) return { success: false, canceled: true }

    try {
      const userDataPath = app.getPath('userData')
      const dbPath = join(userDataPath, 'database.db')
      fs.copyFileSync(dbPath, filePath)
      return { success: true, path: filePath }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('backup:manual-restore', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const { filePaths } = await dialog.showOpenDialog(window, {
      title: 'Select Backup Database to Restore',
      properties: ['openFile'],
      filters: [{ name: 'SQLite Database', extensions: ['db'] }]
    })

    if (!filePaths || filePaths.length === 0) return { success: false, canceled: true }

    const restoreSource = filePaths[0]

    try {
      // Basic validation: try to open it
      const tempDb = new Database(restoreSource)
      const test = tempDb.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table'").get()
      tempDb.close()

      if (test.count === 0) {
        return { success: false, error: 'Invalid database file structure.' }
      }

      // Close current connection, copy file, and re-initialize
      const userDataPath = app.getPath('userData')
      const dbPath = join(userDataPath, 'database.db')
      
      // We need to overwrite the file
      fs.copyFileSync(restoreSource, dbPath)
      
      // Re-init connection
      initDatabase()
      
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('backup:get-list', async () => {
    try {
      const userDataPath = app.getPath('userData')
      const backupsDir = join(userDataPath, 'backups')
      if (!fs.existsSync(backupsDir)) return []
      
      const files = fs.readdirSync(backupsDir)
      const list = files
        .filter(f => f.endsWith('.db'))
        .map(f => {
          const stats = fs.statSync(join(backupsDir, f))
          return {
            filename: f,
            path: join(backupsDir, f),
            createdAt: stats.birthtime,
            size: stats.size
          }
        })
        .sort((a, b) => b.createdAt - a.createdAt)
      return list
    } catch (err) {
      return []
    }
  })

  // --- Reports Handlers ---
  ipcMain.handle('reports:get-daily', async () => {
    return reportsDb.getDaily()
  })

  ipcMain.handle('reports:get-monthly', async () => {
    return reportsDb.getMonthly()
  })

  ipcMain.handle('reports:get-yearly', async () => {
    return reportsDb.getYearly()
  })

  // --- Search Handlers ---
  ipcMain.handle('search:global', async (_, query) => {
    return searchDb.globalSearch(query)
  })

  ipcMain.handle('search:transliterate', async (_, text) => {
    if (!text) return ''
    try {
      const words = text.split(/(\s+)/)
      const translatedWords = await Promise.all(words.map(async (word) => {
        if (!word.trim() || !/[a-zA-Z]/.test(word)) {
          return word
        }
        const url = `https://inputtools.google.com/request?text=${encodeURIComponent(word)}&itc=gu-t-i0-und&num=1&cp=0&cs=1&ie=utf-8&oe=utf-8&app=demopage`
        const response = await fetch(url)
        const data = await response.json()
        if (data && data[0] === 'SUCCESS' && data[1] && data[1][0] && data[1][0].candidates && data[1][0].candidates[0]) {
          return data[1][0].candidates[0]
        }
        return word
      }))
      return translatedWords.join('')
    } catch (err) {
      console.error('Google transliteration error:', err)
      return ''
    }
  })

  // --- Bulk Import Handlers ---
  ipcMain.handle('customer:add-many', async (_, customers) => {
    return customerDb.addMany(customers)
  })

  ipcMain.handle('ledger:add-many', async (_, entries) => {
    return ledgerDb.addMany(entries)
  })

  ipcMain.handle('cash:add-many', async (_, entries) => {
    return cashBookDb.addMany(entries)
  })

  ipcMain.handle('bank:add-many', async (_, entries) => {
    return bankBookDb.addMany(entries)
  })

  // --- Excel Import/Export Handlers ---
  ipcMain.handle('excel:export', async (event, { type, data, title }) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    return excelService.exportData(window, type, data, title)
  })

  ipcMain.handle('excel:import', async (event, { type }) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    return excelService.importData(window, type)
  })
}

// Helper to get active browser window
import { BrowserWindow } from 'electron'
