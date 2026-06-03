import React, { useState, useEffect } from 'react'
import { Search as SearchIcon, Users, FileText, Wallet, Building, ArrowUpRight, ArrowDownLeft, Eye, Calendar, Landmark } from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'
import { useGujlishInput } from '../utils/useGujlishInput'

export default function Search({ onNavigateToLedger }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({
    customers: [],
    ledger: [],
    cash: [],
    bank: []
  })
  const [loading, setLoading] = useState(false)

  const handleSearch = async (val) => {
    setQuery(val)
    if (!val.trim()) {
      setResults({ customers: [], ledger: [], cash: [], bank: [] })
      return
    }

    setLoading(true)
    try {
      const data = await window.api.search.global(val.trim())
      setResults(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const gujlishInput = useGujlishInput('', handleSearch)

  // Calculate totals of matches
  const totalMatches = results.customers.length + results.ledger.length + results.cash.length + results.bank.length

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">વૈશ્વિક શોધખોળ (Global Search Engine)</h1>
        <p className="text-sm text-muted-foreground mt-1">સમગ્ર સિસ્ટમમાં ગ્રાહક, તારીખ, વિગત અથવા રકમથી હિસાબો શોધો</p>
      </div>

      {/* Large Input Box */}
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-muted-foreground">
          <SearchIcon className="w-6 h-6 text-primary" />
        </span>
        <input
          type="text"
          placeholder="શોધો: રમેશભાઈ, HDFC બેંક, ૯૮૭૬૫, રફ વેચાણ, ૨૫૦૦૦, ૨૦૨૬-૦૬-૦૩..."
          className="w-full pl-12 pr-4 py-3 bg-secondary/30 border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200 placeholder:text-muted-foreground/60 text-lg shadow-inner"
          value={gujlishInput.value}
          onKeyDown={gujlishInput.onKeyDown}
          onChange={gujlishInput.onChange}
        />
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground pl-1">
          <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          <span>શોધખોળ ચાલુ છે...</span>
        </div>
      )}

      {query && !loading && (
        <p className="text-xs text-muted-foreground pl-1">
          કુલ <b>{toGujaratiDigits(totalMatches)}</b> વ્યવહારો અને ખાતાઓ મળ્યા
        </p>
      )}

      {/* Results Display */}
      {totalMatches > 0 ? (
        <div className="space-y-6">
          {/* Section 1: Customers */}
          {results.customers.length > 0 && (
            <div className="card-container space-y-4">
              <h3 className="text-sm font-bold text-primary flex items-center gap-1.5 border-b border-border pb-2 uppercase tracking-wider">
                <Users className="w-4 h-4" /> ગ્રાહક ખાતાઓ (Matching Customers)
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.customers.map((c) => (
                  <div key={c.id} className="p-4 bg-secondary/20 border border-border/60 rounded-lg flex items-center justify-between hover:bg-secondary/40 transition-colors">
                    <div>
                      <p className="font-semibold text-foreground">{c.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">મોબાઈલ: {c.mobile ? toGujaratiDigits(c.mobile) : '-'}</p>
                    </div>
                    <button
                      onClick={() => onNavigateToLedger(c)}
                      className="btn-secondary flex items-center gap-1 text-xs py-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> ખાતાવહી જુઓ
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 2: Ledger Transactions */}
          {results.ledger.length > 0 && (
            <div className="card-container p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-border bg-secondary/15 flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-primary uppercase tracking-wider">ખાતાવહી વ્યવહારો (Ledger Transactions)</h3>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-secondary/40 border-b border-border font-semibold text-muted-foreground">
                      <th className="px-6 py-3">તારીખ</th>
                      <th className="px-6 py-3">ગ્રાહક (Party Name)</th>
                      <th className="px-6 py-3">વર્ણન (Description)</th>
                      <th className="px-6 py-3">પ્રકાર</th>
                      <th className="px-6 py-3 text-right text-rose-500">ઉધાર (Debit)</th>
                      <th className="px-6 py-3 text-right text-emerald-500">જમા (Credit)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {results.ledger.map((l) => (
                      <tr key={l.id} className="hover:bg-secondary/10 transition-colors">
                        <td className="px-6 py-3 text-muted-foreground flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {toGujaratiDigits(l.date)}</td>
                        <td className="px-6 py-3 font-semibold text-foreground">{l.customer_name}</td>
                        <td className="px-6 py-3 font-medium text-foreground">{l.description}</td>
                        <td className="px-6 py-3">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground border border-border/80">
                            {l.payment_type === 'cash' ? 'રોકડ' : 'બેંક'}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-right text-rose-500 font-bold">{l.debit > 0 ? formatCurrency(l.debit) : '-'}</td>
                        <td className="px-6 py-3 text-right text-emerald-500 font-bold">{l.credit > 0 ? formatCurrency(l.credit) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section 3: Cash Book Transactions */}
          {results.cash.length > 0 && (
            <div className="card-container p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-border bg-secondary/15 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-primary uppercase tracking-wider">રોકડ મેળ વ્યવહારો (Cash Book Transactions)</h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-secondary/40 border-b border-border font-semibold text-muted-foreground">
                      <th className="px-6 py-3">તારીખ</th>
                      <th className="px-6 py-3">કોને / કોની પાસેથી</th>
                      <th className="px-6 py-3">વર્ણન (Description)</th>
                      <th className="px-6 py-3">રોકડ મેળ પ્રકાર</th>
                      <th className="px-6 py-3 text-right text-emerald-500">આવક (+)</th>
                      <th className="px-6 py-3 text-right text-rose-500">જાવક (-)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {results.cash.map((c) => (
                      <tr key={c.id} className="hover:bg-secondary/10 transition-colors">
                        <td className="px-6 py-3 text-muted-foreground flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {toGujaratiDigits(c.date)}</td>
                        <td className="px-6 py-3 font-semibold text-foreground">{c.party_name || <span className="text-muted-foreground/30 italic font-light">-</span>}</td>
                        <td className="px-6 py-3 text-foreground font-medium">{c.description}</td>
                        <td className="px-6 py-3">
                          <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${c.type === 'in' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                            {c.type === 'in' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                            {c.type === 'in' ? 'આવક' : 'જાવક'}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-right text-emerald-500 font-bold">{c.type === 'in' ? formatCurrency(c.amount) : '-'}</td>
                        <td className="px-6 py-3 text-right text-rose-500 font-bold">{c.type === 'out' ? formatCurrency(c.amount) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section 4: Bank Book Transactions */}
          {results.bank.length > 0 && (
            <div className="card-container p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-border bg-secondary/15 flex items-center gap-2">
                <Building className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-primary uppercase tracking-wider">બેંક મેળ વ્યવહારો (Bank Book Transactions)</h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-secondary/40 border-b border-border font-semibold text-muted-foreground">
                      <th className="px-6 py-3">તારીખ</th>
                      <th className="px-6 py-3">કોને / કોની પાસેથી</th>
                      <th className="px-6 py-3">વ્યવહાર વિગત</th>
                      <th className="px-6 py-3">બેંક / ચેક નંબર</th>
                      <th className="px-6 py-3">સ્ટેટસ</th>
                      <th className="px-6 py-3 text-right text-emerald-500">ડિપોઝીટ (+)</th>
                      <th className="px-6 py-3 text-right text-rose-500">ઉપાડ (-)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {results.bank.map((b) => (
                      <tr key={b.id} className="hover:bg-secondary/10 transition-colors">
                        <td className="px-6 py-3 text-muted-foreground flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {toGujaratiDigits(b.date)}</td>
                        <td className="px-6 py-3 font-semibold text-foreground">{b.party_name || <span className="text-muted-foreground/30 italic font-light">-</span>}</td>
                        <td className="px-6 py-3 text-foreground font-medium">{b.description}</td>
                        <td className="px-6 py-3">
                          <div className="flex flex-col">
                            {b.bank_name && <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground"><Landmark className="w-3 h-3 text-indigo-400" /> {b.bank_name}</span>}
                            {b.cheque_no && <span className="font-mono text-[10px] mt-0.5">ચેક: {toGujaratiDigits(b.cheque_no)}</span>}
                          </div>
                        </td>
                        <td className="px-6 py-3">
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${b.status === 'cleared' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                            {b.status === 'cleared' ? 'Cleared' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-right text-emerald-500 font-bold">{b.type === 'deposit' ? formatCurrency(b.amount) : '-'}</td>
                        <td className="px-6 py-3 text-right text-rose-500 font-bold">{b.type === 'withdrawal' ? formatCurrency(b.amount) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        query && !loading && (
          <div className="card-container text-center py-12 text-muted-foreground font-light">
            કોઈપણ ગ્રાહક, તારીખ, વિગત અથવા રકમના મેળ મળ્યા નથી.
          </div>
        )
      )}
    </div>
  )
}
