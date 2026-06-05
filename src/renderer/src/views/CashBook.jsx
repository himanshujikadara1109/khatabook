import React, { useEffect, useState } from 'react'
import { Plus, Wallet, ArrowUpRight, ArrowDownLeft, Trash2, Calendar, RefreshCw, Search, Edit2, Download, Upload } from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'
import { matchGujlish } from '../../../utils/gujlishSearch'
import { useGujlishInput } from '../utils/useGujlishInput'

export default function CashBook() {
  const [entries, setEntries] = useState([])
  const [cashBalance, setCashBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  
  // Form State
  const [showForm, setShowForm] = useState(false)
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [amount, setAmount] = useState('')
  const [type, setType] = useState('in') // 'in' or 'out'
  const [description, setDescription] = useState('')
  const [partyName, setPartyName] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const gujlishInput = useGujlishInput('', setSearchQuery)
  const [editingId, setEditingId] = useState(null)
  const [customers, setCustomers] = useState([])
  const [selectedIds, setSelectedIds] = useState([])

  const fetchCashBook = async () => {
    setLoading(true)
    try {
      const data = await window.api.cash.getAll()
      
      // Calculate running balance
      let currentBal = 0
      const processed = data.map((entry) => {
        if (entry.type === 'in') {
          currentBal += entry.amount
        } else {
          currentBal -= entry.amount
        }
        return {
          ...entry,
          runningBal: currentBal,
          srNo: entry.id
        }
      })
      
      setEntries([...processed].reverse())
      setCashBalance(currentBal)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchCustomers = async () => {
    try {
      const data = await window.api.customer.getAll()
      setCustomers(data || [])
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchCashBook()
    fetchCustomers()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!amount || isNaN(amount) || Number(amount) <= 0) {
      alert('કૃપા કરીને સાચી રકમ દાખલ કરો!')
      return
    }

    const payload = {
      date,
      amount: Number(amount),
      description,
      type,
      party_name: partyName.trim()
    }

    try {
      if (editingId) {
        await window.api.cash.update(editingId, payload)
      } else {
        await window.api.cash.add(payload)
      }
      setShowForm(false)
      setAmount('')
      setDescription('')
      setPartyName('')
      setEditingId(null)
      fetchCashBook()
    } catch (err) {
      console.error(err)
    }
  }

  const handleEdit = (entry) => {
    setDate(entry.date)
    setAmount(String(entry.amount))
    setType(entry.type)
    setDescription(entry.description || '')
    setPartyName(entry.party_name || '')
    setEditingId(entry.id)
    setShowForm(true)
  }

  const handleCancel = () => {
    setShowForm(false)
    setAmount('')
    setDescription('')
    setPartyName('')
    setEditingId(null)
  }

  const handleToggleForm = () => {
    if (showForm) {
      handleCancel()
    } else {
      setShowForm(true)
    }
  }

  const handleDelete = async (id) => {
    if (confirm('શું તમે ખરેખર આ રોકડ વ્યવહાર ડીલીટ કરવા માંગો છો?')) {
      try {
        await window.api.cash.delete(id)
        setSelectedIds(prev => prev.filter(selId => selId !== id))
        fetchCashBook()
      } catch (err) {
        console.error(err)
      }
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return
    if (confirm(`શું તમે ખરેખર પસંદ કરેલા ${toGujaratiDigits(selectedIds.length)} રોકડ વ્યવહારો ડીલીટ કરવા માંગો છો?`)) {
      try {
        await Promise.all(selectedIds.map(id => window.api.cash.delete(id)))
        setSelectedIds([])
        fetchCashBook()
      } catch (err) {
        console.error(err)
      }
    }
  }

  const formatCurrency = (val) => {
    const isNegative = val < 0
    const absVal = Math.abs(val)
    const formattedVal = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(absVal)
    
    const gujString = toGujaratiDigits(formattedVal)
    return isNegative ? `-${gujString}` : gujString
  }

  const formatDateForDisplay = (dateStr) => {
    if (!dateStr) return ''
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (match) {
      return `${match[3]}-${match[2]}-${match[1]}`
    }
    return dateStr
  }


  const handleExport = async () => {
    try {
      const res = await window.api.excel.exportData('cash', entries, 'Cash_Book')
      if (res.success) {
        alert(`રોકડ મેળ સફળતાપૂર્વક નિકાસ (Export) થઈ ગઈ છે!\nફાઇલ પાથ: ${res.path}`)
      } else if (!res.canceled) {
        alert(`નિકાસ નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  const handleImport = async () => {
    try {
      const res = await window.api.excel.importData('cash')
      if (res.success) {
        if (!res.list || res.list.length === 0) {
          alert('ફાઇલ ખાલી છે અથવા કોઈ રેકોર્ડ મળ્યો નથી.')
          return
        }
        if (confirm(`ફાઈલમાંથી ${toGujaratiDigits(res.list.length)} રોકડ વ્યવહારો મળ્યા છે. શું તમે આ બધા વ્યવહારોને રોકડ મેળમાં આયાત કરવા માંગો છો?`)) {
          await window.api.cash.addMany(res.list)
          alert('બધા વ્યવહારો સફળતાપૂર્વક આયાત થઈ ગયા છે!')
          fetchCashBook()
        }
      } else if (!res.canceled) {
        alert(`આયાત નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  const filteredEntries = entries.filter(entry => {
    const query = searchQuery.trim();
    if (!query) return true;
    
    const party = entry.party_name || '';
    const desc = entry.description || '';
    const amt = String(entry.amount);
    const dateStr = entry.date || '';
    const typeStr = entry.type === 'in' ? 'રોકડ આવક' : 'રોકડ જાવક';
    
    return matchGujlish(party, query) || 
           matchGujlish(desc, query) || 
           amt.includes(query.toLowerCase()) || 
           dateStr.includes(query.toLowerCase()) || 
           typeStr.includes(query.toLowerCase());
  });

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">રોકડ મેળ (Cash Book)</h1>
          <p className="text-sm text-muted-foreground mt-1">બધા જ રોકડ (Cash In / Out) વ્યવહારોનું રજિસ્ટર</p>
        </div>
        <div className="flex gap-2">
          {selectedIds.length > 0 && (
            <button
              onClick={handleDeleteSelected}
              className="btn-secondary bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/20 flex items-center gap-2 text-xs py-2 px-4"
            >
              <Trash2 className="w-4 h-4" /> પસંદ કરેલ ડીલીટ કરો ({toGujaratiDigits(selectedIds.length)})
            </button>
          )}
          <button
            onClick={handleImport}
            className="btn-secondary flex items-center gap-2 text-xs py-2"
          >
            <Upload className="w-4 h-4" /> આયાત (Import)
          </button>
          <button
            onClick={handleExport}
            className="btn-secondary flex items-center gap-2 text-xs py-2"
          >
            <Download className="w-4 h-4" /> નિકાસ (Export)
          </button>
          <button
            onClick={handleToggleForm}
            className="btn-primary flex items-center gap-2 text-xs py-2"
          >
            <Plus className="w-4 h-4" /> નવી રોકડ એન્ટ્રી
          </button>
        </div>
      </div>

      {/* Summary Balance Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-container flex items-center justify-between border-l-4 border-l-blue-500 bg-secondary/15 md:col-span-1">
          <div>
            <p className="text-xs text-muted-foreground uppercase font-semibold">હાથ પર રોકડ સિલક</p>
            <h3 className="text-2xl font-bold mt-1 text-blue-500">{formatCurrency(cashBalance)}</h3>
          </div>
          <div className="p-3 bg-blue-500/10 text-blue-500 rounded-xl">
            <Wallet className="w-6 h-6" />
          </div>
        </div>
        <div className="card-container md:col-span-2 text-xs text-muted-foreground leading-relaxed flex items-center">
          <p>
            રોકડ મેળ દ્વારા તમે ઓફિસના નાના-મોટા ખર્ચ, ઓનર મૂડી અથવા કોઈપણ ગ્રાહક સિવાયના રોકડ વ્યવહારો સીધા જ મેનેજ કરી શકો છો. જ્યારે તમે ગ્રાહકના ખાતામાં રોકડ (Cash) પ્રકારની એન્ટ્રી કરશો ત્યારે તે ઓટોમેટિકલી અહીં સેવ થઈ જશે.
          </p>
        </div>
      </div>

      {/* Add Cash Entry Form */}
      {showForm && (
        <div className="card-container border border-primary/20 bg-primary/5 p-6 animate-in slide-in-from-top-4 duration-200">
          <h3 className="font-bold text-sm mb-4">{editingId ? 'રોકડ વ્યવહાર સુધારો' : 'નવી રોકડ વ્યવહાર એન્ટ્રી'}</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">તારીખ</label>
                <input
                  type="date"
                  className="input-field py-1.5"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">વ્યવહાર પ્રકાર</label>
                <select
                  className="input-field py-1.5"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  <option value="in">આવક (Cash In) - મળેલ રોકડા</option>
                  <option value="out">જાવક (Cash Out) - ચૂકવેલ રોકડા</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">રકમ (રૂપિયા)</label>
                <input
                  type="number"
                  placeholder="0.00"
                  className="input-field py-1.5"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">કોને / કોની પાસેથી (Party Name)</label>
                <select
                  className="input-field py-1.5"
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                >
                  <option value="">-- ગ્રાહક પસંદ કરો (Select Party) --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.name} {c.mobile ? `(${c.mobile})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">વર્ણન / વિગત</label>
              <input
                type="text"
                placeholder="ખર્ચ અથવા વ્યવહારની વિગત લખો (દા.ત. ચા-પાણી ખર્ચ)"
                className="input-field py-1.5"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCancel}
                className="btn-secondary text-xs py-1.5"
              >
                રદ કરો
              </button>
              <button
                type="submit"
                className="btn-primary text-xs py-1.5"
              >
                {editingId ? 'ફેરફાર સાચવો' : 'સાચવો (Save)'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search Filter */}
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
          <Search className="w-5 h-5" />
        </span>
        <input
          type="text"
          placeholder="રોકડ મેળમાં શોધો (પાર્ટી, વિગત, રકમ અથવા તારીખ)..."
          className="input-field pl-10"
          value={gujlishInput.value}
          onKeyDown={gujlishInput.onKeyDown}
          onChange={gujlishInput.onChange}
        />
      </div>

      {/* Cash Book Grid */}
      <div className="card-container p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-secondary/40 border-b border-border text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                <th className="px-6 py-4 text-center w-12 shrink-0">
                  <input
                    type="checkbox"
                    className="rounded border-border bg-secondary/50 text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                    checked={filteredEntries.length > 0 && selectedIds.length === filteredEntries.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(filteredEntries.map(entry => entry.id))
                      } else {
                        setSelectedIds([])
                      }
                    }}
                  />
                </th>
                <th className="px-6 py-4 text-center">ક્રમ (No.)</th>
                <th className="px-6 py-4">તારીખ (Date)</th>
                <th className="px-6 py-4">કોને / કોની પાસેથી (Party)</th>
                <th className="px-6 py-4">વિગત (Description)</th>
                <th className="px-6 py-4">વ્યવહાર (Type)</th>
                <th className="px-6 py-4 text-right text-emerald-500">આવક (+)</th>
                <th className="px-6 py-4 text-right text-rose-500">જાવક (-)</th>
                <th className="px-6 py-4 text-right">રોકડ સિલક (Running Balance)</th>
                <th className="px-6 py-4 text-center">ક્રિયા (Action)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan="10" className="px-6 py-8 text-center text-muted-foreground">
                    રોકડ મેળ લોડ થઈ રહ્યું છે...
                  </td>
                </tr>
              ) : filteredEntries.length > 0 ? (
                filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-secondary/15 transition-colors">
                    <td className="px-6 py-4 text-center w-12 shrink-0">
                      <input
                        type="checkbox"
                        className="rounded border-border bg-secondary/50 text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                        checked={selectedIds.includes(entry.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(prev => [...prev, entry.id])
                          } else {
                            setSelectedIds(prev => prev.filter(id => id !== entry.id))
                          }
                        }}
                      />
                    </td>
                    <td className="px-6 py-4 text-center font-bold text-muted-foreground">
                      {entry.srNo}
                    </td>
                    <td className="px-6 py-4 text-xs whitespace-nowrap text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-primary" /> {toGujaratiDigits(formatDateForDisplay(entry.date))}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-foreground whitespace-nowrap">
                      {entry.party_name || <span className="text-muted-foreground/30 italic font-light">-</span>}
                    </td>
                    <td className="px-6 py-4 font-medium text-foreground max-w-md truncate">
                      {entry.description || <span className="text-muted-foreground/30 italic font-light">કોઈ વિગત નથી</span>}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${entry.type === 'in' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                        {entry.type === 'in' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                        {entry.type === 'in' ? 'રોકડ આવક' : 'રોકડ જાવક'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right text-emerald-500 font-semibold">
                      {entry.type === 'in' ? formatCurrency(entry.amount) : '-'}
                    </td>
                    <td className="px-6 py-4 text-right text-rose-500 font-semibold">
                      {entry.type === 'out' ? formatCurrency(entry.amount) : '-'}
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-foreground">
                      {formatCurrency(entry.runningBal)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          title="સુધારો"
                          onClick={() => handleEdit(entry)}
                          className="p-1 text-primary hover:bg-primary/10 rounded transition-all"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          title="ડીલીટ"
                          onClick={() => handleDelete(entry.id)}
                          className="p-1 text-rose-500 hover:bg-rose-500/10 rounded transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="10" className="px-6 py-12 text-center text-muted-foreground">
                    {searchQuery ? 'શોધ પરિણામોમાં કોઈ વ્યવહાર મળ્યો નથી.' : 'રોકડ મેળ હજુ ખાલી છે.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
