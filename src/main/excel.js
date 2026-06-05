import * as XLSX from 'xlsx'
import { dialog } from 'electron'
import { join } from 'path'
import { app } from 'electron'
import fs from 'fs'

// Helper to sanitize filename
function sanitizeFilename(name) {
  return name.replace(/[^a-zA-Z0-9_ -]/g, '')
}

// Format numbers in English digits for spreadsheet compatibility
function cleanNumber(val) {
  if (val === undefined || val === null || val === '') return 0
  if (typeof val === 'number') return val
  // Parse Gujarati/Indian digits if needed, but standard parseFloat is fine
  const cleaned = String(val).replace(/,/g, '').trim()
  const parsed = parseFloat(cleaned)
  return isNaN(parsed) ? 0 : parsed
}

// Normalize date string from Excel (DD-MM-YYYY or DD/MM/YYYY) to YYYY-MM-DD
function normalizeDateString(dateStr) {
  if (!dateStr) return new Date().toISOString().split('T')[0]
  
  const trimmed = String(dateStr).trim()
  
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed
  }
  
  // DD-MM-YYYY
  const matchDDMMYYYY = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/)
  if (matchDDMMYYYY) {
    const day = matchDDMMYYYY[1].padStart(2, '0')
    const month = matchDDMMYYYY[2].padStart(2, '0')
    const year = matchDDMMYYYY[3]
    return `${year}-${month}-${day}`
  }
  
  // DD/MM/YYYY
  const matchDDMMYYYYSlash = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (matchDDMMYYYYSlash) {
    const day = matchDDMMYYYYSlash[1].padStart(2, '0')
    const month = matchDDMMYYYYSlash[2].padStart(2, '0')
    const year = matchDDMMYYYYSlash[3]
    return `${year}-${month}-${day}`
  }

  // Fallback: try parsing with standard Date
  try {
    const d = new Date(trimmed)
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0]
    }
  } catch (e) {}
  
  return trimmed
}


export const excelService = {
  /**
   * Export data to Excel/CSV with automatic formatting and summary totals
   */
  async exportData(window, type, data, title) {
    let headers = []
    let rows = []
    let defaultFilename = sanitizeFilename(title || type)

    // Build headers and rows based on export type
    if (type === 'ledger') {
      headers = [
        'તારીખ (Date)',
        'વિગત (Description)',
        'ચુકવણી પ્રકાર (Payment)',
        'ઉધાર રકમ (Debit)',
        'જમા રકમ (Credit)',
        'બાકી સિલક (Running Balance)'
      ]
      
      let runningBal = 0
      data.forEach(item => {
        const debit = cleanNumber(item.debit)
        const credit = cleanNumber(item.credit)
        runningBal += (debit - credit)
        
        rows.push([
          item.date || '',
          item.description || '',
          item.payment_type === 'cash' ? 'રોકડ (Cash)' : `બેંક (Bank)${item.cheque_no ? ` [ચેક: ${item.cheque_no}]` : ''}`,
          debit || 0,
          credit || 0,
          runningBal
        ])
      })

      // Add summary row at bottom
      const totalDebit = data.reduce((sum, item) => sum + cleanNumber(item.debit), 0)
      const totalCredit = data.reduce((sum, item) => sum + cleanNumber(item.credit), 0)
      rows.push([]) // empty row separator
      rows.push([
        'કુલ સરવાળો (Total)',
        '',
        '',
        totalDebit,
        totalCredit,
        totalDebit - totalCredit
      ])
    } 
    else if (type === 'customers') {
      headers = [
        'ગ્રાહકનું નામ (Customer Name)',
        'મોબાઈલ (Mobile)',
        'વોટ્સએપ (WhatsApp)',
        'ઇમેઇલ (Email)',
        'સરનામું (Address)',
        'કુલ ઉધાર (Total Debit)',
        'કુલ જમા (Total Credit)',
        'બાકી રકમ (Outstanding)'
      ]
      
      data.forEach(item => {
        rows.push([
          item.name || '',
          item.mobile || '',
          item.whatsapp || '',
          item.email || '',
          item.address || '',
          cleanNumber(item.total_debit),
          cleanNumber(item.total_credit),
          cleanNumber(item.pending_amount)
        ])
      })

      // Summary row
      const totalDebit = data.reduce((sum, item) => sum + cleanNumber(item.total_debit), 0)
      const totalCredit = data.reduce((sum, item) => sum + cleanNumber(item.total_credit), 0)
      const totalPending = data.reduce((sum, item) => sum + cleanNumber(item.pending_amount), 0)
      rows.push([])
      rows.push([
        'કુલ સરવાળો (Total)',
        '',
        '',
        '',
        '',
        totalDebit,
        totalCredit,
        totalPending
      ])
    } 
    else if (type === 'cash') {
      headers = [
        'તારીખ (Date)',
        'પાર્ટીનું નામ (Party Name)',
        'વર્ણન (Description)',
        'વ્યવહાર પ્રકાર (Type)',
        'આવક રકમ (Income +)',
        'જાવક રકમ (Expense -)',
        'રોકડ સિલક (Running Balance)'
      ]

      let balance = 0
      data.forEach(item => {
        const amt = cleanNumber(item.amount)
        if (item.type === 'in') {
          balance += amt
          rows.push([item.date, item.party_name || '', item.description || '', 'આવક (Cash In)', amt, 0, balance])
        } else {
          balance -= amt
          rows.push([item.date, item.party_name || '', item.description || '', 'જાવક (Cash Out)', 0, amt, balance])
        }
      })

      const totalIn = data.filter(i => i.type === 'in').reduce((sum, i) => sum + cleanNumber(i.amount), 0)
      const totalOut = data.filter(i => i.type === 'out').reduce((sum, i) => sum + cleanNumber(i.amount), 0)
      rows.push([])
      rows.push([
        'કુલ સરવાળો (Total)',
        '',
        '',
        '',
        totalIn,
        totalOut,
        totalIn - totalOut
      ])
    } 
    else if (type === 'bank') {
      headers = [
        'તારીખ (Date)',
        'પાર્ટીનું નામ (Party Name)',
        'બેંક નામ (Bank)',
        'ચેક નંબર (Cheque No)',
        'વિગત (Description)',
        'પ્રકાર (Type)',
        'સ્ટેટસ (Status)',
        'રકમ (Amount)',
        'શિલ્લક (Running Balance)'
      ]

      let balance = 0
      data.forEach(item => {
        const amt = cleanNumber(item.amount)
        const isDeposit = item.type === 'deposit'
        const isCleared = item.status === 'cleared'
        
        if (isCleared) {
          balance += isDeposit ? amt : -amt
        }

        rows.push([
          item.date,
          item.party_name || '',
          item.bank_name || '',
          item.cheque_no || '',
          item.description || '',
          isDeposit ? 'જમા (Deposit)' : 'ઉપાડ (Withdrawal)',
          isCleared ? 'ક્લિયર (Cleared)' : 'પેન્ડિંગ (Pending)',
          amt,
          isCleared ? balance : 'Unreconciled'
        ])
      })

      const totalDeposit = data.reduce((sum, i) => sum + (i.type === 'deposit' ? cleanNumber(i.amount) : 0), 0)
      const totalWithdrawal = data.reduce((sum, i) => sum + (i.type === 'withdrawal' ? cleanNumber(i.amount) : 0), 0)
      rows.push([])
      rows.push([
        'કુલ સરવાળો (Total)',
        '',
        '',
        '',
        '',
        '',
        '',
        `જમા: ${totalDeposit} / ઉપાડ: ${totalWithdrawal}`,
        data.filter(i => i.status === 'cleared').reduce((sum, i) => sum + (i.type === 'deposit' ? cleanNumber(i.amount) : -cleanNumber(i.amount)), 0)
      ])
    } 
    else if (type.startsWith('reports_')) {
      const reportSubtype = type.split('_')[1]
      if (reportSubtype === 'daily') {
        headers = [
          'તારીખ (Date)',
          'રોકડ આવક (+)',
          'રોકડ જાવક (-)',
          'બેંક ડિપોઝીટ (+)',
          'બેંક ઉપાડ (-)',
          'ચોખ્ખો વેપાર મેળ'
        ]
        data.forEach(item => {
          rows.push([
            item.date || '',
            cleanNumber(item.cash_in),
            cleanNumber(item.cash_out),
            cleanNumber(item.bank_in),
            cleanNumber(item.bank_out),
            (cleanNumber(item.cash_in) - cleanNumber(item.cash_out)) + (cleanNumber(item.bank_in) - cleanNumber(item.bank_out))
          ])
        })
      } 
      else if (reportSubtype === 'monthly') {
        headers = [
          'માસ (Month)',
          'રોકડ આવક (+)',
          'રોકડ જાવક (-)',
          'બેંક આવક (+)',
          'બેંક ઉપાડ (-)',
          'ચોખ્ખો વેપાર મેળ'
        ]
        data.forEach(item => {
          rows.push([
            item.month_str || '',
            cleanNumber(item.cash_in),
            cleanNumber(item.cash_out),
            cleanNumber(item.bank_in),
            cleanNumber(item.bank_out),
            (cleanNumber(item.cash_in) - cleanNumber(item.cash_out)) + (cleanNumber(item.bank_in) - cleanNumber(item.bank_out))
          ])
        })
      } 
      else if (reportSubtype === 'yearly') {
        headers = [
          'વર્ષ (Year)',
          'રોકડ આવક (+)',
          'રોકડ જાવક (-)',
          'બેંક આવક (+)',
          'બેંક ઉપાડ (-)',
          'ચોખ્ખો વેપાર મેળ'
        ]
        data.forEach(item => {
          rows.push([
            item.year_str || '',
            cleanNumber(item.cash_in),
            cleanNumber(item.cash_out),
            cleanNumber(item.bank_in),
            cleanNumber(item.bank_out),
            (cleanNumber(item.cash_in) - cleanNumber(item.cash_out)) + (cleanNumber(item.bank_in) - cleanNumber(item.bank_out))
          ])
        })
      } 
      else if (reportSubtype === 'nohisab') {
        headers = [
          'ગ્રાહકનું નામ (Customer Name)',
          'સંપર્ક નંબર (Contact)',
          'સરનામું (Address)',
          'કુલ ઉધાર (Total Debit)',
          'કુલ જમા (Total Credit)',
          'બાકી રકમ (Outstanding)'
        ]
        data.forEach(item => {
          rows.push([
            item.name || '',
            item.mobile || '',
            item.address || '',
            cleanNumber(item.total_debit),
            cleanNumber(item.total_credit),
            cleanNumber(item.pending_amount)
          ])
        })
      }
    }

    // Open Save Dialog
    const { filePath } = await dialog.showSaveDialog(window, {
      title: 'નિકાસ ફાઇલ સાચવો (Save Export File)',
      defaultPath: join(app.getPath('downloads'), `${defaultFilename}_${new Date().toISOString().split('T')[0]}`),
      filters: [
        { name: 'Excel Worksheets (*.xlsx)', extensions: ['xlsx'] },
        { name: 'CSV Comma Delimited (*.csv)', extensions: ['csv'] }
      ]
    })

    if (!filePath) return { success: false, canceled: true }

    try {
      const isCsv = filePath.toLowerCase().endsWith('.csv')
      
      // Create SheetJS Worksheet
      const wsData = [headers, ...rows]
      const ws = XLSX.utils.aoa_to_sheet(wsData)

      // Set nice column widths
      const maxLen = (val) => val !== undefined && val !== null ? String(val).length : 0
      const colWidths = headers.map((h, colIdx) => {
        let max = maxLen(h)
        for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
          const cellVal = rows[rowIdx][colIdx]
          const len = maxLen(cellVal)
          if (len > max) max = len
        }
        return { wch: Math.max(max + 3, 10) }
      })
      ws['!cols'] = colWidths

      // Create Workbook
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Data')

      if (isCsv) {
        // Write CSV
        const csvContent = XLSX.utils.sheet_to_csv(ws)
        // Add UTF-8 BOM so Gujarati font opens correctly in Excel
        fs.writeFileSync(filePath, '\uFEFF' + csvContent, 'utf-8')
      } else {
        // Write XLSX
        XLSX.writeFile(wb, filePath)
      }

      return { success: true, path: filePath }
    } catch (err) {
      console.error(err)
      return { success: false, error: err.message }
    }
  },

  /**
   * Import data from Excel/CSV and map fields dynamically
   */
  async importData(window, type) {
    const { filePaths } = await dialog.showOpenDialog(window, {
      title: 'આયાત કરવા માટે ફાઈલ પસંદ કરો (Select File to Import)',
      properties: ['openFile'],
      filters: [
        { name: 'Excel or CSV Files', extensions: ['xlsx', 'xls', 'csv'] }
      ]
    })

    if (!filePaths || filePaths.length === 0) return { success: false, canceled: true }

    const filePath = filePaths[0]

    try {
      const fileBuffer = fs.readFileSync(filePath)
      const wb = XLSX.read(fileBuffer, { type: 'buffer' })
      const sheetName = wb.SheetNames[0]
      const ws = wb.Sheets[sheetName]
      
      // Parse raw JSON rows (header-first row)
      const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1 })
      if (rawRows.length < 2) {
        return { success: false, error: 'ફાઈલ ખાલી છે અથવા કોઈ રેકોર્ડ્સ નથી.' }
      }

      const headers = rawRows[0].map(h => String(h).trim().toLowerCase())
      const dataRows = rawRows.slice(1)

      const mappedList = []

      // Helper to check header match from possible variations
      function getColIndex(variations) {
        return headers.findIndex(h => variations.some(v => h.includes(v.toLowerCase()) || v.toLowerCase().includes(h)))
      }

      if (type === 'customers') {
        const nameIdx = getColIndex(['નામ', 'name', 'party', 'ગ્રાહક', 'customer'])
        const mobileIdx = getColIndex(['મોબાઈલ', 'mobile', 'phone', 'નંબર', 'સંપર્ક', 'contact'])
        const whatsappIdx = getColIndex(['whatsapp', 'વોટ્સએપ'])
        const emailIdx = getColIndex(['email', 'ઇમેઇલ'])
        const addressIdx = getColIndex(['સરનામું', 'address', 'સરનામુ', 'પતો'])

        if (nameIdx === -1) {
          return { success: false, error: "ગ્રાહકનું 'નામ (Name)' કોલમ મળ્યું નથી. કૃપા કરીને ચેક કરો." }
        }

        dataRows.forEach(row => {
          const nameVal = row[nameIdx] ? String(row[nameIdx]).trim() : ''
          if (!nameVal) return // skip empty names

          mappedList.push({
            name: nameVal,
            mobile: mobileIdx !== -1 && row[mobileIdx] ? String(row[mobileIdx]).trim() : '',
            whatsapp: whatsappIdx !== -1 && row[whatsappIdx] ? String(row[whatsappIdx]).trim() : '',
            email: emailIdx !== -1 && row[emailIdx] ? String(row[emailIdx]).trim() : '',
            address: addressIdx !== -1 && row[addressIdx] ? String(row[addressIdx]).trim() : ''
          })
        })
      } 
      else if (type === 'ledger') {
        const dateIdx = getColIndex(['તારીખ', 'date', 'time'])
        const descIdx = getColIndex(['વર્ણન', 'વિગત', 'description', 'details', 'particulars'])
        const payTypeIdx = getColIndex(['પ્રકાર', 'type', 'payment', 'ચુકવણી'])
        const debitIdx = getColIndex(['ઉધાર', 'debit', 'sale', 'આપેલ'])
        const creditIdx = getColIndex(['જમા', 'credit', 'payment received', 'મળેલ'])
        const chequeIdx = getColIndex(['ચેક', 'cheque', 'instrument'])
        const bankIdx = getColIndex(['બેંક', 'bank'])

        if (debitIdx === -1 && creditIdx === -1) {
          return { success: false, error: "ઉધાર (Debit) અથવા જમા (Credit) કોલમ મળ્યું નથી." }
        }

        dataRows.forEach(row => {
          let dateVal = dateIdx !== -1 && row[dateIdx] ? String(row[dateIdx]).trim() : new Date().toISOString().split('T')[0]
          // Format date if it's Excel serialized date number
          if (!isNaN(dateVal) && Number(dateVal) > 40000) {
            try {
              const excelDate = new Date((Number(dateVal) - 25569) * 86400 * 1000)
              dateVal = excelDate.toISOString().split('T')[0]
            } catch (e) {}
          } else {
            dateVal = normalizeDateString(dateVal)
          }
          
          const descriptionVal = descIdx !== -1 && row[descIdx] ? String(row[descIdx]).trim() : ''
          const debitVal = debitIdx !== -1 ? cleanNumber(row[debitIdx]) : 0
          const creditVal = creditIdx !== -1 ? cleanNumber(row[creditIdx]) : 0
          
          // Skip rows with 0 amount
          if (debitVal === 0 && creditVal === 0) return

          let paymentType = 'cash'
          if (payTypeIdx !== -1 && row[payTypeIdx]) {
            const val = String(row[payTypeIdx]).toLowerCase()
            if (val.includes('bank') || val.includes('બેંક') || val.includes('cheque') || val.includes('ચેક')) {
              paymentType = 'bank'
            }
          } else if ((bankIdx !== -1 && row[bankIdx]) || (chequeIdx !== -1 && row[chequeIdx])) {
            paymentType = 'bank'
          }

          mappedList.push({
            date: dateVal,
            description: descriptionVal,
            debit: debitVal,
            credit: creditVal,
            payment_type: paymentType,
            cheque_no: chequeIdx !== -1 && row[chequeIdx] ? String(row[chequeIdx]).trim() : '',
            bank_name: bankIdx !== -1 && row[bankIdx] ? String(row[bankIdx]).trim() : ''
          })
        })
      } 
      else if (type === 'cash') {
        const dateIdx = getColIndex(['તારીખ', 'date'])
        const partyIdx = getColIndex(['પાર્ટી', 'party', 'નામ', 'name', 'કોને', 'કોની'])
        const descIdx = getColIndex(['વર્ણન', 'વિગત', 'description'])
        const amtIdx = getColIndex(['રકમ', 'amount', 'રૂપિયા', 'value'])
        const typeIdx = getColIndex(['પ્રકાર', 'type', 'વ્યવહાર'])
        const incomeIdx = getColIndex(['આવક', 'income', 'in'])
        const expenseIdx = getColIndex(['જાવક', 'expense', 'out'])

        dataRows.forEach(row => {
          let dateVal = dateIdx !== -1 && row[dateIdx] ? String(row[dateIdx]).trim() : new Date().toISOString().split('T')[0]
          if (!isNaN(dateVal) && Number(dateVal) > 40000) {
            try {
              const excelDate = new Date((Number(dateVal) - 25569) * 86400 * 1000)
              dateVal = excelDate.toISOString().split('T')[0]
            } catch (e) {}
          } else {
            dateVal = normalizeDateString(dateVal)
          }

          const partyVal = partyIdx !== -1 && row[partyIdx] ? String(row[partyIdx]).trim() : ''
          const descriptionVal = descIdx !== -1 && row[descIdx] ? String(row[descIdx]).trim() : ''

          let amt = 0
          let transType = 'in'

          if (incomeIdx !== -1 || expenseIdx !== -1) {
            const inc = incomeIdx !== -1 ? cleanNumber(row[incomeIdx]) : 0
            const exp = expenseIdx !== -1 ? cleanNumber(row[expenseIdx]) : 0
            if (inc > 0) {
              amt = inc
              transType = 'in'
            } else if (exp > 0) {
              amt = exp
              transType = 'out'
            } else {
              return // skip zero rows
            }
          } else {
            if (amtIdx === -1) return
            amt = cleanNumber(row[amtIdx])
            if (amt === 0) return

            if (typeIdx !== -1 && row[typeIdx]) {
              const t = String(row[typeIdx]).toLowerCase()
              if (t.includes('out') || t.includes('જાવક') || t.includes('expense') || t.includes('ચૂકવેલ')) {
                transType = 'out'
              }
            }
          }

          mappedList.push({
            date: dateVal,
            party_name: partyVal,
            description: descriptionVal,
            amount: amt,
            type: transType
          })
        })
      } 
      else if (type === 'bank') {
        const dateIdx = getColIndex(['તારીખ', 'date'])
        const partyIdx = getColIndex(['પાર્ટી', 'party', 'નામ', 'name'])
        const bankIdx = getColIndex(['બેંક', 'bank'])
        const chequeIdx = getColIndex(['ચેક', 'cheque'])
        const descIdx = getColIndex(['વર્ણન', 'વિગત', 'description'])
        const typeIdx = getColIndex(['પ્રકાર', 'type'])
        const statusIdx = getColIndex(['સ્ટેટસ', 'status'])
        const amtIdx = getColIndex(['રકમ', 'amount', 'રૂપિયા'])
        const depIdx = getColIndex(['જમા', 'deposit', 'in'])
        const wdrIdx = getColIndex(['ઉપાડ', 'withdrawal', 'out'])

        dataRows.forEach(row => {
          let dateVal = dateIdx !== -1 && row[dateIdx] ? String(row[dateIdx]).trim() : new Date().toISOString().split('T')[0]
          if (!isNaN(dateVal) && Number(dateVal) > 40000) {
            try {
              const excelDate = new Date((Number(dateVal) - 25569) * 86400 * 1000)
              dateVal = excelDate.toISOString().split('T')[0]
            } catch (e) {}
          } else {
            dateVal = normalizeDateString(dateVal)
          }

          const partyVal = partyIdx !== -1 && row[partyIdx] ? String(row[partyIdx]).trim() : ''
          const bankNameVal = bankIdx !== -1 && row[bankIdx] ? String(row[bankIdx]).trim() : ''
          const chequeNoVal = chequeIdx !== -1 && row[chequeIdx] ? String(row[chequeIdx]).trim() : ''
          const descriptionVal = descIdx !== -1 && row[descIdx] ? String(row[descIdx]).trim() : ''

          let amt = 0
          let transType = 'deposit'

          if (depIdx !== -1 || wdrIdx !== -1) {
            const dep = depIdx !== -1 ? cleanNumber(row[depIdx]) : 0
            const wdr = wdrIdx !== -1 ? cleanNumber(row[wdrIdx]) : 0
            if (dep > 0) {
              amt = dep
              transType = 'deposit'
            } else if (wdr > 0) {
              amt = wdr
              transType = 'withdrawal'
            } else {
              return
            }
          } else {
            if (amtIdx === -1) return
            amt = cleanNumber(row[amtIdx])
            if (amt === 0) return

            if (typeIdx !== -1 && row[typeIdx]) {
              const t = String(row[typeIdx]).toLowerCase()
              if (t.includes('withdrawal') || t.includes('ઉપાડ') || t.includes('out')) {
                transType = 'withdrawal'
              }
            }
          }

          let statusVal = chequeNoVal ? 'pending' : 'cleared'
          if (statusIdx !== -1 && row[statusIdx]) {
            const s = String(row[statusIdx]).toLowerCase()
            if (s.includes('clear') || s.includes('ક્લિયર')) {
              statusVal = 'cleared'
            } else if (s.includes('pend') || s.includes('પેન્ડિંગ')) {
              statusVal = 'pending'
            }
          }

          mappedList.push({
            date: dateVal,
            party_name: partyVal,
            bank_name: bankNameVal,
            cheque_no: chequeNoVal,
            description: descriptionVal,
            type: transType,
            status: statusVal,
            amount: amt
          })
        })
      }

      return { success: true, count: mappedList.length, list: mappedList }
    } catch (err) {
      console.error(err)
      return { success: false, error: err.message }
    }
  }
}
