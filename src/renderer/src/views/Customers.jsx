import React, { useEffect, useState } from 'react'
import { Plus, Search, UserPlus, Phone, Mail, MapPin, Eye, Edit2, Trash2, X, Download, Upload } from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'
import { matchGujlish } from '../../../utils/gujlishSearch'
import { useGujlishInput } from '../utils/useGujlishInput'

export default function Customers({ onNavigateToLedger }) {
  const [customers, setCustomers] = useState([])
  const [filteredCustomers, setFilteredCustomers] = useState([])
  const [search, setSearch] = useState('')
  const gujlishInput = useGujlishInput('', setSearch)
  const [showModal, setShowModal] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  
  // Form State
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  
  const fetchCustomers = async () => {
    try {
      const data = await window.api.customer.getAll()
      setCustomers(data)
      setFilteredCustomers(data)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchCustomers()
  }, [])

  useEffect(() => {
    const results = customers.filter(c => 
      matchGujlish(c.name, search) ||
      (c.mobile && c.mobile.includes(search))
    )
    setFilteredCustomers(results)
  }, [search, customers])

  const handleOpenAddModal = () => {
    setIsEdit(false)
    setName('')
    setMobile('')
    setWhatsapp('')
    setEmail('')
    setAddress('')
    setShowModal(true)
  }

  const handleOpenEditModal = (c) => {
    setIsEdit(true)
    setSelectedId(c.id)
    setName(c.name)
    setMobile(c.mobile || '')
    setWhatsapp(c.whatsapp || '')
    setEmail(c.email || '')
    setAddress(c.address || '')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const payload = { name, mobile, whatsapp, email, address }
    
    try {
      if (isEdit) {
        await window.api.customer.update(selectedId, payload)
      } else {
        await window.api.customer.add(payload)
      }
      setShowModal(false)
      fetchCustomers()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDelete = async (id, name) => {
    if (confirm(`શું તમે ખરેખર ગ્રાહક "${name}" ને ડીલીટ કરવા માંગો છો? આનાથી તેમની ખાતાવહીની તમામ એન્ટ્રી પણ ડીલીટ થઈ જશે!`)) {
      try {
        await window.api.customer.delete(id)
        fetchCustomers()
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
    return isNegative ? `-${gujString} (જમા)` : `${gujString} (ઉધાર)`
  }

  const handleExport = async () => {
    try {
      const res = await window.api.excel.exportData('customers', customers, 'Customers_List')
      if (res.success) {
        alert(`ગ્રાહકોની યાદી સફળતાપૂર્વક નિકાસ (Export) થઈ ગઈ છે!\nફાઇલ પાથ: ${res.path}`)
      } else if (!res.canceled) {
        alert(`નિકાસ નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  const handleImport = async () => {
    try {
      const res = await window.api.excel.importData('customers')
      if (res.success) {
        if (!res.list || res.list.length === 0) {
          alert('ફાઇલ ખાલી છે અથવા કોઈ રેકોર્ડ મળ્યો નથી.')
          return
        }
        if (confirm(`ફાઈલમાંથી ${toGujaratiDigits(res.list.length)} ગ્રાહકો મળ્યા છે. શું તમે આ બધા ગ્રાહકોને આયાત કરવા માંગો છો?`)) {
          await window.api.customer.addMany(res.list)
          alert('બધા ગ્રાહકો સફળતાપૂર્વક આયાત થઈ ગયા છે!')
          fetchCustomers()
        }
      } else if (!res.canceled) {
        alert(`આયાત નિષ્ફળ ગઈ: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Search Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">ગ્રાહકોની યાદી (Customers)</h1>
          <p className="text-sm text-muted-foreground mt-1">બધા જ સક્રિય પાર્ટી અને કસ્ટમર્સના ખાતાની માહિતી</p>
        </div>
        <div className="flex gap-2">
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
            onClick={handleOpenAddModal}
            className="btn-primary flex items-center gap-2 text-xs py-2"
          >
            <Plus className="w-4 h-4" /> નવો ગ્રાહક ઉમેરો
          </button>
        </div>
      </div>

      {/* Search Filter */}
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
          <Search className="w-5 h-5" />
        </span>
        <input
          type="text"
          placeholder="ગ્રાહકનું નામ અથવા મોબાઈલ નંબર શોધો..."
          className="input-field pl-10"
          value={gujlishInput.value}
          onKeyDown={gujlishInput.onKeyDown}
          onChange={gujlishInput.onChange}
        />
      </div>

      {/* Customer Directory Table */}
      <div className="card-container p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-secondary/40 border-b border-border text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                <th className="px-6 py-4">ગ્રાહકનું નામ (Party Name)</th>
                <th className="px-6 py-4">સંપર્ક નંબર (Contact)</th>
                <th className="px-6 py-4">સરનામું (Address)</th>
                <th className="px-6 py-4 text-right">બાકી રકમ (Outstanding)</th>
                <th className="px-6 py-4 text-center">ક્રિયાઓ (Actions)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-6 py-4 font-medium text-foreground">
                      <div className="flex flex-col">
                        <span 
                          onClick={() => onNavigateToLedger(c)}
                          className="hover:underline cursor-pointer text-primary font-semibold"
                        >
                          {c.name}
                        </span>
                        {c.email && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Mail className="w-3 h-3" /> {c.email}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col text-xs text-muted-foreground gap-0.5">
                        {c.mobile && (
                          <span className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-emerald-500" /> {toGujaratiDigits(c.mobile)}
                          </span>
                        )}
                        {c.whatsapp && (
                          <span className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-green-400" /> WhatsApp: {toGujaratiDigits(c.whatsapp)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 max-w-xs truncate">
                      {c.address ? (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="w-3.5 h-3.5 shrink-0" /> {c.address}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/40">-</span>
                      )}
                    </td>
                    <td className={`px-6 py-4 text-right font-bold ${c.pending_amount > 0 ? 'text-rose-500' : c.pending_amount < 0 ? 'text-emerald-500' : 'text-muted-foreground'}`}>
                      {c.pending_amount !== 0 ? formatCurrency(c.pending_amount) : 'સિલ્લક સરભર (૦)'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          title="ખાતાવહી જુઓ"
                          onClick={() => onNavigateToLedger(c)}
                          className="p-1.5 bg-primary/10 text-primary rounded hover:bg-primary hover:text-primary-foreground transition-all"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          title="સુધારો"
                          onClick={() => handleOpenEditModal(c)}
                          className="p-1.5 bg-amber-500/10 text-amber-500 rounded hover:bg-amber-500 hover:text-white transition-all"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          title="ડીલીટ કરો"
                          onClick={() => handleDelete(c.id, c.name)}
                          className="p-1.5 bg-rose-500/10 text-rose-500 rounded hover:bg-rose-500 hover:text-white transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-muted-foreground">
                    કોઈ ગ્રાહકો મળ્યા નથી.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-card border border-border rounded-xl shadow-2xl overflow-hidden relative animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-border flex justify-between items-center bg-secondary/20">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-primary" />
                {isEdit ? 'ગ્રાહકની માહિતી સુધારો' : 'નવો ગ્રાહક ઉમેરો'}
              </h3>
              <button 
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">ગ્રાહક / પાર્ટીનું નામ *</label>
                <input
                  type="text"
                  required
                  placeholder="ગ્રાહકનું નામ લખો"
                  className="input-field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">મોબાઈલ નંબર</label>
                  <input
                    type="text"
                    placeholder="મોબાઈલ દાખલ કરો"
                    className="input-field"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">WhatsApp નંબર</label>
                  <input
                    type="text"
                    placeholder="WhatsApp દાખલ કરો"
                    className="input-field"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">ઇમેઇલ એડ્રેસ</label>
                <input
                  type="email"
                  placeholder="email@example.com"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">સરનામું (Address)</label>
                <textarea
                  placeholder="સરનામું લખો..."
                  rows="3"
                  className="input-field resize-none"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                ></textarea>
              </div>

              <div className="pt-4 border-t border-border flex justify-end gap-3 bg-secondary/10 -mx-6 -mb-6 p-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary text-xs"
                >
                  બંધ કરો
                </button>
                <button
                  type="submit"
                  className="btn-primary text-xs"
                >
                  {isEdit ? 'ફેરફાર સાચવો' : 'ઉમેરો'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
