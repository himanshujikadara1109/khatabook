import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import crypto from 'crypto'
import fs from 'fs'
import { matchGujlish } from '../utils/gujlishSearch'

// Generate SHA-256 password hash
export function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex')
}

let db

export function initDatabase() {
  const userDataPath = app.getPath('userData')
  const dbPath = join(userDataPath, 'database.db')
  
  // Make sure directories exist
  const backupsDir = join(userDataPath, 'backups')
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true })
  }
  const exportsDir = join(userDataPath, 'exports')
  if (!fs.existsSync(exportsDir)) {
    fs.mkdirSync(exportsDir, { recursive: true })
  }

  db = new Database(dbPath, { verbose: console.log })
  
  // Register custom Gujlish phonetic search function in SQLite
  db.function('match_gujlish', (text, query) => {
    if (!text || !query) return 0
    return matchGujlish(text, query) ? 1 : 0
  })

  // Enable foreign keys
  db.pragma('foreign_keys = ON')

  // Run migrations / table creation
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'user')) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mobile TEXT,
      whatsapp TEXT,
      email TEXT,
      address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      description TEXT,
      debit REAL DEFAULT 0,
      credit REAL DEFAULT 0,
      payment_type TEXT CHECK(payment_type IN ('cash', 'bank')) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cash_book (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      type TEXT CHECK(type IN ('in', 'out')) NOT NULL,
      party_name TEXT,
      ledger_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bank_book (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      type TEXT CHECK(type IN ('deposit', 'withdrawal')) NOT NULL,
      cheque_no TEXT,
      bank_name TEXT,
      status TEXT CHECK(status IN ('pending', 'cleared')) DEFAULT 'pending',
      party_name TEXT,
      ledger_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  // Run migrations for existing database files
  try {
    db.exec("ALTER TABLE cash_book ADD COLUMN party_name TEXT")
  } catch (e) {
    // Ignore: column already exists
  }
  try {
    db.exec("ALTER TABLE bank_book ADD COLUMN party_name TEXT")
  } catch (e) {
    // Ignore: column already exists
  }
  try {
    db.exec("ALTER TABLE cash_book ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP")
  } catch (e) {
    // Ignore: column already exists
  }
  try {
    db.exec("ALTER TABLE bank_book ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP")
  } catch (e) {
    // Ignore: column already exists
  }
  try {
    db.exec("ALTER TABLE cash_book ADD COLUMN ledger_id INTEGER")
  } catch (e) {
    // Ignore: column already exists
  }
  try {
    db.exec("ALTER TABLE bank_book ADD COLUMN ledger_id INTEGER")
  } catch (e) {
    // Ignore: column already exists
  }

  // Seed default admin user if none exist
  const userCount = db.prepare('SELECT count(*) as count FROM users').get()
  if (userCount.count === 0) {
    const adminHash = hashPassword('admin')
    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run('admin', adminHash, 'admin')
    const userHash = hashPassword('user')
    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run('user', userHash, 'user')
  }

  // Seed default settings if none exist
  const settingsCount = db.prepare('SELECT count(*) as count FROM settings').get()
  if (settingsCount.count === 0) {
    const defaultSettings = [
      ['company_name', 'Diamond Office'],
      ['logo', ''],
      ['address', 'Diamond Market, Surat, Gujarat'],
      ['phone', '+91 98765 43210'],
      ['email', 'info@diamondoffice.com'],
      ['theme', 'dark'],
      ['gujarati_font', 'Noto Sans Gujarati']
    ]
    const insertSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
    const transaction = db.transaction((settings) => {
      for (const [key, value] of settings) {
        insertSetting.run(key, value)
      }
    })
    transaction(defaultSettings)
  }

  console.log('Database initialized successfully at:', dbPath)
  return dbPath
}

// User helper methods
export const userDb = {
  authenticate: (username, password) => {
    const hash = hashPassword(password)
    const user = db.prepare('SELECT id, username, role FROM users WHERE username = ? AND password_hash = ?').get(username, hash)
    return user || null
  },
  updatePassword: (userId, newPassword) => {
    const hash = hashPassword(newPassword)
    return db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, userId).changes > 0
  },
  addUser: (username, password, role) => {
    try {
      const hash = hashPassword(password)
      const info = db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run(username, hash, role)
      return { success: true, id: info.lastInsertRowid }
    } catch (err) {
      return { success: false, error: err.message }
    }
  },
  getUsers: () => {
    return db.prepare('SELECT id, username, role FROM users').all()
  },
  deleteUser: (id) => {
    return db.prepare('DELETE FROM users WHERE id = ?').run(id).changes > 0
  }
}

// Customer helper methods
export const customerDb = {
  getAll: () => {
    // Computes dynamic pending (debit - credit) and completed balances from customer's ledger, direct cash, and direct bank
    const rows = db.prepare(`
      SELECT c.*, 
        COALESCE((SELECT SUM(debit) FROM ledger WHERE customer_id = c.id), 0) as ledger_debit,
        COALESCE((SELECT SUM(credit) FROM ledger WHERE customer_id = c.id), 0) as ledger_credit,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE LOWER(TRIM(party_name)) = LOWER(TRIM(c.name)) AND type = 'out' AND ledger_id IS NULL), 0) as cash_debit,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE LOWER(TRIM(party_name)) = LOWER(TRIM(c.name)) AND type = 'in' AND ledger_id IS NULL), 0) as cash_credit,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE LOWER(TRIM(party_name)) = LOWER(TRIM(c.name)) AND type = 'withdrawal' AND ledger_id IS NULL), 0) as bank_debit,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE LOWER(TRIM(party_name)) = LOWER(TRIM(c.name)) AND type = 'deposit' AND ledger_id IS NULL), 0) as bank_credit
      FROM customers c
      ORDER BY c.name ASC
    `).all()

    return rows.map(row => {
      const total_debit = row.ledger_debit + row.cash_debit + row.bank_debit
      const total_credit = row.ledger_credit + row.cash_credit + row.bank_credit
      return {
        id: row.id,
        name: row.name,
        mobile: row.mobile,
        whatsapp: row.whatsapp,
        email: row.email,
        address: row.address,
        created_at: row.created_at,
        total_debit,
        total_credit,
        pending_amount: total_debit - total_credit
      }
    })
  },
  getById: (id) => {
    return db.prepare('SELECT * FROM customers WHERE id = ?').get(id)
  },
  add: (customer) => {
    const info = db.prepare(
      'INSERT INTO customers (name, mobile, whatsapp, email, address) VALUES (?, ?, ?, ?, ?)'
    ).run(customer.name, customer.mobile, customer.whatsapp, customer.email, customer.address)
    return info.lastInsertRowid
  },
  addMany: (customers) => {
    const stmt = db.prepare(
      'INSERT INTO customers (name, mobile, whatsapp, email, address) VALUES (?, ?, ?, ?, ?)'
    )
    const transaction = db.transaction((list) => {
      for (const c of list) {
        stmt.run(c.name, c.mobile, c.whatsapp, c.email, c.address)
      }
    })
    transaction(customers)
    return true
  },
  update: (id, customer) => {
    return db.prepare(
      'UPDATE customers SET name = ?, mobile = ?, whatsapp = ?, email = ?, address = ? WHERE id = ?'
    ).run(customer.name, customer.mobile, customer.whatsapp, customer.email, customer.address, id).changes > 0
  },
  delete: (id) => {
    return db.prepare('DELETE FROM customers WHERE id = ?').run(id).changes > 0
  }
}

// Ledger helper methods
export const ledgerDb = {
  getByCustomer: (customerId) => {
    return db.prepare('SELECT * FROM ledger WHERE customer_id = ? ORDER BY date ASC, id ASC').all(customerId)
  },
  add: (entry) => {
    const transaction = db.transaction((e) => {
      // Add ledger entry
      const info = db.prepare(
        'INSERT INTO ledger (customer_id, date, description, debit, credit, payment_type) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(e.customer_id, e.date, e.description, e.debit || 0, e.credit || 0, e.payment_type)
      
      const ledgerId = info.lastInsertRowid

      // Also automatically create corresponding Cash Book or Bank Book entries
      if (e.payment_type === 'cash') {
        const cashAmount = e.credit > 0 ? e.credit : e.debit
        const cashType = e.credit > 0 ? 'in' : 'out'
        if (cashAmount > 0) {
          db.prepare('INSERT INTO cash_book (date, amount, description, type, party_name, ledger_id) VALUES (?, ?, ?, ?, ?, ?)')
            .run(e.date, cashAmount, e.description || '', cashType, e.party_name || 'Customer', ledgerId)
        }
      } else if (e.payment_type === 'bank') {
        const bankAmount = e.credit > 0 ? e.credit : e.debit
        const bankType = e.credit > 0 ? 'deposit' : 'withdrawal'
        if (bankAmount > 0) {
          db.prepare(
            'INSERT INTO bank_book (date, amount, description, type, cheque_no, bank_name, status, party_name, ledger_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
          ).run(
            e.date,
            bankAmount,
            e.description || '',
            bankType,
            e.cheque_no || '',
            e.bank_name || '',
            e.cheque_no ? 'pending' : 'cleared',
            e.party_name || 'Customer',
            ledgerId
          )
        }
      }
      return ledgerId
    })
    return transaction(entry)
  },
  addMany: (entries) => {
    const transaction = db.transaction((list) => {
      for (const e of list) {
        ledgerDb.add(e)
      }
    })
    transaction(entries)
    return true
  },
  delete: (id) => {
    const transaction = db.transaction((ledgerId) => {
      db.prepare('DELETE FROM cash_book WHERE ledger_id = ?').run(ledgerId)
      db.prepare('DELETE FROM bank_book WHERE ledger_id = ?').run(ledgerId)
      return db.prepare('DELETE FROM ledger WHERE id = ?').run(ledgerId).changes > 0
    })
    return transaction(id)
  }
}

// Cash Book helper methods
export const cashBookDb = {
  getAll: () => {
    return db.prepare('SELECT * FROM cash_book ORDER BY id ASC').all()
  },
  add: (entry) => {
    const info = db.prepare(
      'INSERT INTO cash_book (date, amount, description, type, party_name) VALUES (?, ?, ?, ?, ?)'
    ).run(entry.date, entry.amount, entry.description, entry.type, entry.party_name || '')
    return info.lastInsertRowid
  },
  addMany: (entries) => {
    const stmt = db.prepare(
      'INSERT INTO cash_book (date, amount, description, type, party_name) VALUES (?, ?, ?, ?, ?)'
    )
    const transaction = db.transaction((list) => {
      for (const e of list) {
        stmt.run(e.date, e.amount, e.description, e.type, e.party_name || '')
      }
    })
    transaction(entries)
    return true
  },
  delete: (id) => {
    return db.prepare('DELETE FROM cash_book WHERE id = ?').run(id).changes > 0
  },
  update: (id, entry) => {
    return db.prepare(
      'UPDATE cash_book SET date = ?, amount = ?, description = ?, type = ?, party_name = ? WHERE id = ?'
    ).run(entry.date, entry.amount, entry.description, entry.type, entry.party_name || '', id).changes > 0
  }
}

// Bank Book helper methods
export const bankBookDb = {
  getAll: () => {
    return db.prepare('SELECT * FROM bank_book ORDER BY date ASC, id ASC').all()
  },
  add: (entry) => {
    const info = db.prepare(
      'INSERT INTO bank_book (date, amount, description, type, cheque_no, bank_name, status, party_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(entry.date, entry.amount, entry.description, entry.type, entry.cheque_no || '', entry.bank_name || '', entry.status || 'pending', entry.party_name || '')
    return info.lastInsertRowid
  },
  addMany: (entries) => {
    const stmt = db.prepare(
      'INSERT INTO bank_book (date, amount, description, type, cheque_no, bank_name, status, party_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    const transaction = db.transaction((list) => {
      for (const e of list) {
        stmt.run(e.date, e.amount, e.description, e.type, e.cheque_no || '', e.bank_name || '', e.status || 'pending', e.party_name || '')
      }
    })
    transaction(entries)
    return true
  },
  updateStatus: (id, status) => {
    return db.prepare('UPDATE bank_book SET status = ? WHERE id = ?').run(status, id).changes > 0
  },
  delete: (id) => {
    return db.prepare('DELETE FROM bank_book WHERE id = ?').run(id).changes > 0
  },
  update: (id, entry) => {
    return db.prepare(
      'UPDATE bank_book SET date = ?, amount = ?, description = ?, type = ?, cheque_no = ?, bank_name = ?, status = ?, party_name = ? WHERE id = ?'
    ).run(
      entry.date,
      entry.amount,
      entry.description,
      entry.type,
      entry.cheque_no || '',
      entry.bank_name || '',
      entry.status || 'pending',
      entry.party_name || '',
      id
    ).changes > 0
  }
}

// Settings helper methods
export const settingsDb = {
  getAll: () => {
    const rows = db.prepare('SELECT * FROM settings').all()
    const config = {}
    rows.forEach(row => {
      config[row.key] = row.value
    })
    return config
  },
  set: (key, value) => {
    return db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value).changes > 0
  },
  setMany: (settingsObj) => {
    const transaction = db.transaction((settings) => {
      const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
      for (const [key, value] of Object.entries(settings)) {
        stmt.run(key, String(value))
      }
    })
    transaction(settingsObj)
    return true
  }
}

// Dashboard statistics
export const dashboardDb = {
  getSummary: () => {
    // Running cash balance
    const cashFlow = db.prepare(`
      SELECT 
        SUM(CASE WHEN type = 'in' THEN amount ELSE 0 END) as cash_in,
        SUM(CASE WHEN type = 'out' THEN amount ELSE 0 END) as cash_out
      FROM cash_book
    `).get()
    const cashBalance = (cashFlow.cash_in || 0) - (cashFlow.cash_out || 0)

    // Running bank balance
    const bankFlow = db.prepare(`
      SELECT 
        SUM(CASE WHEN type = 'deposit' THEN amount ELSE 0 END) as deposit,
        SUM(CASE WHEN type = 'withdrawal' THEN amount ELSE 0 END) as withdrawal
      FROM bank_book
      WHERE status = 'cleared'
    `).get()
    const bankBalance = (bankFlow.deposit || 0) - (bankFlow.withdrawal || 0)

    // Outstanding, Receivables (sum of positive balances) and Payables (sum of negative balances)
    const customersList = customerDb.getAll()
    let receivables = 0
    let payables = 0
    customersList.forEach(c => {
      if (c.pending_amount > 0) receivables += c.pending_amount
      if (c.pending_amount < 0) payables += Math.abs(c.pending_amount)
    })
    const outstanding = receivables - payables

    // Count customers
    const customersCount = db.prepare('SELECT count(*) as count FROM customers').get().count

    // Sales (ledger entries with debit > 0 representing diamond sales)
    // Purchases (ledger entries with credit > 0 representing diamond purchases)
    // For simplicity, we define Sale/Purchase in ledger by looking at Debit/Credit:
    // Debit = Sales to customers, Credit = Payments received OR purchase transactions.
    // Let's filter: we can sum debits as sales and credits as payments/purchases.
    // Let's also compute Today's Sale/Purchase
    const offset = new Date().getTimezoneOffset()
    const today = new Date(new Date().getTime() - (offset * 60 * 1000)).toISOString().split('T')[0]
    
    const todaySales = db.prepare('SELECT COALESCE(SUM(debit), 0) as total FROM ledger WHERE date = ?').get(today).total
    const todayPurchases = db.prepare('SELECT COALESCE(SUM(credit), 0) as total FROM ledger WHERE date = ?').get(today).total
    
    const todayCashIn = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM cash_book WHERE date = ? AND type = 'in'").get(today).total
    const todayCashOut = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM cash_book WHERE date = ? AND type = 'out'").get(today).total
    
    const todayBankDeposit = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM bank_book WHERE date = ? AND type = 'deposit'").get(today).total
    const todayBankWithdrawal = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM bank_book WHERE date = ? AND type = 'withdrawal'").get(today).total

    return {
      cashBalance,
      bankBalance,
      outstanding,
      receivables,
      payables,
      activeCustomers: customersCount,
      todaySales,
      todayPurchases,
      todayCashIn,
      todayCashOut,
      todayBankDeposit,
      todayBankWithdrawal
    }
  },
  
  getMonthlyCharts: () => {
    // Group sales (debit) and purchases (credit) by month for current year
    const currentYear = new Date().getFullYear().toString()
    const data = db.prepare(`
      SELECT 
        strftime('%m', date) as month,
        SUM(debit) as sales,
        SUM(credit) as purchases
      FROM ledger
      WHERE strftime('%Y', date) = ?
      GROUP BY month
      ORDER BY month ASC
    `).all(currentYear)

    // Map month number to names
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const chartData = months.map((m, idx) => {
      const monthStr = (idx + 1).toString().padStart(2, '0')
      const monthData = data.find(d => d.month === monthStr)
      return {
        name: m,
        Sales: monthData ? monthData.sales : 0,
        Purchases: monthData ? monthData.purchases : 0,
        Profit: monthData ? (monthData.sales - monthData.purchases) : 0
      }
    })

    return chartData
  }
}

export const reportsDb = {
  getDaily: () => {
    return db.prepare(`
      SELECT 
        d.date,
        COALESCE(SUM(d.sales), 0) as sales,
        COALESCE(SUM(d.purchases), 0) as purchases,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE date = d.date AND type = 'in'), 0) as cash_in,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE date = d.date AND type = 'out'), 0) as cash_out,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE date = d.date AND type = 'deposit' AND status = 'cleared'), 0) as bank_in,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE date = d.date AND type = 'withdrawal' AND status = 'cleared'), 0) as bank_out
      FROM (
        SELECT date, SUM(debit) as sales, SUM(credit) as purchases FROM ledger GROUP BY date
        UNION
        SELECT date, 0 as sales, 0 as purchases FROM cash_book GROUP BY date
        UNION
        SELECT date, 0 as sales, 0 as purchases FROM bank_book GROUP BY date
      ) d
      GROUP BY d.date
      ORDER BY d.date DESC
      LIMIT 100
    `).all()
  },
  getMonthly: () => {
    return db.prepare(`
      SELECT 
        strftime('%Y-%m', d.date) as month_str,
        COALESCE(SUM(d.sales), 0) as sales,
        COALESCE(SUM(d.purchases), 0) as purchases,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE strftime('%Y-%m', date) = strftime('%Y-%m', d.date) AND type = 'in'), 0) as cash_in,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE strftime('%Y-%m', date) = strftime('%Y-%m', d.date) AND type = 'out'), 0) as cash_out,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE strftime('%Y-%m', date) = strftime('%Y-%m', d.date) AND type = 'deposit' AND status = 'cleared'), 0) as bank_in,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE strftime('%Y-%m', date) = strftime('%Y-%m', d.date) AND type = 'withdrawal' AND status = 'cleared'), 0) as bank_out
      FROM (
        SELECT date, SUM(debit) as sales, SUM(credit) as purchases FROM ledger GROUP BY date
        UNION
        SELECT date, 0 as sales, 0 as purchases FROM cash_book GROUP BY date
        UNION
        SELECT date, 0 as sales, 0 as purchases FROM bank_book GROUP BY date
      ) d
      GROUP BY month_str
      ORDER BY month_str DESC
    `).all()
  },
  getYearly: () => {
    return db.prepare(`
      SELECT 
        strftime('%Y', d.date) as year_str,
        COALESCE(SUM(d.sales), 0) as sales,
        COALESCE(SUM(d.purchases), 0) as purchases,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE strftime('%Y', date) = strftime('%Y', d.date) AND type = 'in'), 0) as cash_in,
        COALESCE((SELECT SUM(amount) FROM cash_book WHERE strftime('%Y', date) = strftime('%Y', d.date) AND type = 'out'), 0) as cash_out,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE strftime('%Y', date) = strftime('%Y', d.date) AND type = 'deposit' AND status = 'cleared'), 0) as bank_in,
        COALESCE((SELECT SUM(amount) FROM bank_book WHERE strftime('%Y', date) = strftime('%Y', d.date) AND type = 'withdrawal' AND status = 'cleared'), 0) as bank_out
      FROM (
        SELECT date, SUM(debit) as sales, SUM(credit) as purchases FROM ledger GROUP BY date
        UNION
        SELECT date, 0 as sales, 0 as purchases FROM cash_book GROUP BY date
        UNION
        SELECT date, 0 as sales, 0 as purchases FROM bank_book GROUP BY date
      ) d
      GROUP BY year_str
      ORDER BY year_str DESC
    `).all()
  }
}

export const searchDb = {
  globalSearch: (query) => {
    if (!query) return { customers: [], ledger: [], cash: [], bank: [] }
    
    const term = `%${query}%`
    
    // Search customers
    const customers = db.prepare(`
      SELECT * FROM customers 
      WHERE match_gujlish(name, ?) = 1 OR mobile LIKE ? OR whatsapp LIKE ? OR email LIKE ? OR address LIKE ?
      LIMIT 20
    `).all(query, term, term, term, term)

    // Search ledger (join with customers to get party name)
    const ledger = db.prepare(`
      SELECT l.*, c.name as customer_name 
      FROM ledger l
      JOIN customers c ON l.customer_id = c.id
      WHERE match_gujlish(c.name, ?) = 1 OR match_gujlish(l.description, ?) = 1 OR l.debit LIKE ? OR l.credit LIKE ? OR l.date LIKE ?
      LIMIT 30
    `).all(query, query, term, term, term)

    // Search cash book
    const cash = db.prepare(`
      SELECT * FROM cash_book 
      WHERE match_gujlish(party_name, ?) = 1 OR match_gujlish(description, ?) = 1 OR amount LIKE ? OR date LIKE ?
      LIMIT 20
    `).all(query, query, term, term)

    // Search bank book
    const bank = db.prepare(`
      SELECT * FROM bank_book 
      WHERE match_gujlish(party_name, ?) = 1 OR match_gujlish(description, ?) = 1 OR match_gujlish(bank_name, ?) = 1 OR amount LIKE ? OR cheque_no LIKE ? OR date LIKE ?
      LIMIT 20
    `).all(query, query, query, term, term, term)

    return {
      customers,
      ledger,
      cash,
      bank
    }
  }
}
