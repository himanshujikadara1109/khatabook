import React, { useEffect, useState } from 'react'
import { Plus, Building, CheckCircle2, Clock, Trash2, Calendar, Landmark, Search, Edit2, Download, Upload } from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'
import { matchGujlish } from '../../../utils/gujlishSearch'
import { useGujlishInput } from '../utils/useGujlishInput'

export default function BankBook() {
  const [entries, setEntries] = useState([])
  const [bankBalance, setBankBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  
  // Form State
  const [showForm, setShowForm] = useState(false)
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [amount, setAmount] = useState('')
  const [type, setType] = useState('deposit') // 'deposit' or 'withdrawal'
  const [description, setDescription] = useState('')
  const [chequeNo, setChequeNo] = useState('')
  const [bankName, setBankName] = useState('')
  const [status, setStatus] = useState('cleared') // direct bank entries are usually cleared instantly, cheque can be pending
  const [partyName, setPartyName] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const gujlishInput = useGujlishInput('', setSearchQuery)
  const [editingId, setEditingId] = useState(null)
  const [customers, setCustomers] = useState([])
  const [selectedIds, setSelectedIds] = useState([])

  const fetchBankBook = async () => {
    setLoading(true)
    try {
      const data = await window.api.bank.getAll()
      
      // Calculate running balance of CLEARED entries
      let currentBal = 0
      const processed = data.map((entry) => {
        if (entry.status === 'cleared') {
          if (entry.type === 'deposit') {
            currentBal += entry.amount
          } else {
            currentBal -= entry.amount
          }
        }
        return {
          ...entry,
          runningBal: currentBal,
          srNo: entry.id
        }
      })
      
      setEntries([...processed].reverse())
      
      // Get bank balance
      const summary = await window.api.dashboard.getSummary()
      setBankBalance(summary.bankBalance)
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
    fetchBankBook()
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
      cheque_no: chequeNo,
      bank_name: bankName,
      status: editingId ? status : (chequeNo ? 'pending' : 'cleared'),
      party_name: partyName.trim()
    }

    try {
      if (editingId) {
        await window.api.bank.update(editingId, payload)
      } else {
        await window.api.bank.add(payload)
      }
      setShowForm(false)
      setAmount('')
      setDescription('')
      setChequeNo('')
      setBankName('')
      setPartyName('')
      setEditingId(null)
      fetchBankBook()
    } catch (err) {
      console.error(err)
    }
  }

  const handleEdit = (entry) => {
    setDate(entry.date)
    setAmount(String(entry.amount))
    setType(entry.type)
    setDescription(entry.description || '')
    setChequeNo(entry.cheque_no || '')
    setBankName(entry.bank_name || '')
    setStatus(entry.status || 'cleared')
    setPartyName(entry.party_name || '')
    setEditingId(entry.id)
    setShowForm(true)
  }

  const handleCancel = () => {
    setShowForm(false)
    setAmount('')
    setDescription('')
    setChequeNo('')
    setBankName('')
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

  const handleToggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'pending' ? 'cleared' : 'pending'
    try {
      await window.api.bank.updateStatus(id, newStatus)
      fetchBankBook()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDelete = async (id) => {
    if (confirm('શું તમે ખરેખર આ બેંક વ્યવહાર ડીલીટ કરવા માંગો છો?')) {
      try {
        await window.api.bank.delete(id)
        setSelectedIds(prev => prev.filter(selId => selId !== id))
        fetchBankBook()
      } catch (err) {
        console.error(err)
      }
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return
    if (confirm(`શું તમે ખરેખર પસંદ કરેલા ${toGujaratiDigits(selectedIds.length)} બેંક વ્યવહારો ડીલીટ કરવા માંગો છો?`)) {
      try {
        await Promise.all(selectedIds.map(id => window.api.bank.delete(id)))
        setSelectedIds([])
        fetchBankBook()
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
      const res = await window.api.excel.exportData('bank', entries, 'Bank_Book')
      if (res.success) {
        alert(`બેંક મેળ સફળતાપૂર્વક નિકાસ (Export) થઈ ગઈ છે!\nફાઇલ પાથ: ${res.path}`)
      } else if (!res.canceled) {
        alert(`નિકાસ નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  const handleImport = async () => {
    try {
      const res = await window.api.excel.importData('bank')
      if (res.success) {
        if (!res.list || res.list.length === 0) {
          alert('ફાઇલ ખાલી છે અથવા કોઈ રેકોર્ડ મળ્યો નથી.')
          return
        }
        if (confirm(`ફાઈલમાંથી ${toGujaratiDigits(res.list.length)} બેંક વ્યવહારો મળ્યા છે. શું તમે આ બધા વ્યવહારોને બેંક મેળમાં આયાત કરવા માંગો છો?`)) {
          await window.api.bank.addMany(res.list)
          alert('બધા વ્યવહારો સફળતાપૂર્વક આયાત થઈ ગયા છે!')
          fetchBankBook()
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
    const cheque = entry.cheque_no || '';
    const bank = entry.bank_name || '';
    const typeStr = entry.type === 'deposit' ? 'જમા' : 'ઉપાડ';
    
    return matchGujlish(party, query) || 
           matchGujlish(desc, query) || 
           matchGujlish(bank, query) ||
           amt.includes(query.toLowerCase()) || 
           dateStr.includes(query.toLowerCase()) || 
           cheque.includes(query.toLowerCase()) || 
           typeStr.includes(query.toLowerCase());
  });

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">બેંક મેળ (Bank Book)</h1>
          <p className="text-sm text-muted-foreground mt-1">બેંક ખાતાના જમા-ઉધાર વ્યવહારો અને ચેક રેકોર્ડ્સ</p>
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
            <Plus className="w-4 h-4" /> નવી બેંક એન્ટ્રી
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-container flex items-center justify-between border-l-4 border-l-indigo-500 bg-secondary/15 md:col-span-1">
          <div>
            <p className="text-xs text-muted-foreground uppercase font-semibold">કુલ ક્લિયર બેંક સિલક</p>
            <h3 className="text-2xl font-bold mt-1 text-indigo-500">{formatCurrency(bankBalance)}</h3>
          </div>
          <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-xl">
            <Building className="w-6 h-6" />
          </div>
        </div>
        <div className="card-container md:col-span-2 text-xs text-muted-foreground leading-relaxed flex items-center">
          <p>
            નોંધ: બેંક સિલ્લકની ગણતરી ફક્ત **ક્લિયર થયેલા (Cleared)** વ્યવહારો અને ચેક પર આધારિત છે. જે ચેક **પેન્ડિંગ (Pending)** હશે તે બેલેન્સમાં ઉમેરાશે નહીં. ચેક ક્લિયર થતાં જ બાજુના બટન પર ક્લિક કરીને તેને રિકન્સાઈલ (Reconcile) કરો.
          </p>
        </div>
      </div>

      {/* Add Bank Entry Form */}
      {showForm && (
        <div className="card-container border border-primary/20 bg-primary/5 p-6 animate-in slide-in-from-top-4 duration-200">
          <h3 className="font-bold text-sm mb-4">{editingId ? 'બેંક વ્યવહાર સુધારો' : 'નવી બેંક વ્યવહાર એન્ટ્રી'}</h3>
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
                  <option value="deposit">જમા (Deposit) - બેંકમાં જમા કરાવેલ</option>
                  <option value="withdrawal">ઉપાડ (Withdrawal) - બેંકમાંથી ઉપાડેલ</option>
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

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">ચેક નંબર (જો હોય તો)</label>
                <input
                  type="text"
                  placeholder="Cheque No"
                  className="input-field py-1.5"
                  value={chequeNo}
                  onChange={(e) => setChequeNo(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">બેંકનું નામ</label>
                <input
                  type="text"
                  placeholder="HDFC, SBI, ICICI..."
                  className="input-field py-1.5"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-muted-foreground font-medium">વર્ણન / વિગત</label>
                <input
                  type="text"
                  placeholder="બેંક વ્યવહારની ટૂંકી વિગત (દા.ત. વ્યાજ મળ્યું)"
                  className="input-field py-1.5"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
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
          placeholder="બેંક મેળમાં શોધો (પાર્ટી, બેંક, વિગત, ચેક અથવા તારીખ)..."
          className="input-field pl-10"
          value={gujlishInput.value}
          onKeyDown={gujlishInput.onKeyDown}
          onChange={gujlishInput.onChange}
        />
      </div>

      {/* Bank Book List */}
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
                <th className="px-6 py-4">બેંક વિગતો (Bank Details)</th>
                <th className="px-6 py-4">ચેક નંબર (Cheque No)</th>
                <th className="px-6 py-4">સ્ટેટસ (Status)</th>
                <th className="px-6 py-4 text-right text-emerald-500">જમા (+)</th>
                <th className="px-6 py-4 text-right text-rose-500">ઉપાડ (-)</th>
                <th className="px-6 py-4 text-right">શિલ્લક (Running Balance)</th>
                <th className="px-6 py-4 text-center">ક્રિયા (Action)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan="11" className="px-6 py-8 text-center text-muted-foreground">
                    બેંક મેળ લોડ થઈ રહ્યું છે...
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
                    <td className="px-6 py-4 font-medium text-foreground">
                      <div className="flex flex-col">
                        <span>{entry.description || 'બેંક ટ્રાન્ઝેક્શન'}</span>
                        {entry.bank_name && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Landmark className="w-3 h-3 text-indigo-400" /> {entry.bank_name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">
                      {entry.cheque_no ? toGujaratiDigits(entry.cheque_no) : <span className="text-muted-foreground/30 font-sans">-</span>}
                    </td>
                    <td className="px-6 py-4">
                      {entry.cheque_no ? (
                        <button
                          onClick={() => handleToggleStatus(entry.id, entry.status)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold hover:opacity-80 transition-all ${entry.status === 'cleared' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'}`}
                        >
                          {entry.status === 'cleared' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> ક્લિયર (Cleared)
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5" /> પેન્ડિંગ (Pending)
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          <CheckCircle2 className="w-3.5 h-3.5" /> ક્લિયર
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right text-emerald-500 font-semibold">
                      {entry.type === 'deposit' ? formatCurrency(entry.amount) : '-'}
                    </td>
                    <td className="px-6 py-4 text-right text-rose-500 font-semibold">
                      {entry.type === 'withdrawal' ? formatCurrency(entry.amount) : '-'}
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-foreground">
                      {entry.status === 'cleared' ? formatCurrency(entry.runningBal) : <span className="text-muted-foreground text-xs font-normal italic">Unreconciled</span>}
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
                  <td colSpan="11" className="px-6 py-12 text-center text-muted-foreground">
                    {searchQuery ? 'શોધ પરિણામોમાં કોઈ વ્યવહાર મળ્યો નથી.' : 'બેંક મેળ હજુ ખાલી છે.'}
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
