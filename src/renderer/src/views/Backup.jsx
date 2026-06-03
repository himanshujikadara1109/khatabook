import React, { useEffect, useState } from 'react'
import { Database, FileDown, FileUp, ShieldCheck, AlertTriangle, RefreshCw, Calendar } from 'lucide-react'
import { toGujaratiDigits } from '../utils/gujaratiCalendar'

export default function Backup() {
  const [backups, setBackups] = useState([])
  const [loading, setLoading] = useState(false)

  const fetchBackups = async () => {
    try {
      const list = await window.api.backup.getList()
      setBackups(list)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchBackups()
  }, [])

  const handleCreateAutoBackup = async () => {
    setLoading(true)
    try {
      const res = await window.api.backup.createAuto()
      if (res.success) {
        alert(`ઓટો બેકઅપ સફળતાપૂર્વક લેવાઈ ગયો છે!\nફાઇલ પાથ: ${res.path}`)
        fetchBackups()
      } else {
        alert(`બેકઅપ નિષ્ફળ ગયો: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleManualExport = async () => {
    try {
      const res = await window.api.backup.manualSave()
      if (res.success) {
        alert(`બેકઅપ ફાઇલ સેવ થઇ ગઈ છે!\nપાથ: ${res.path}`)
      } else if (!res.canceled) {
        alert(`સેવ નિષ્ફળ ગયો: ${res.error}`)
      }
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  const handleManualRestore = async () => {
    if (confirm("ચેતવણી: આ બેકઅપ રીસ્ટોર કરવાથી તમારો અત્યારનો બધો જ ડેટા બદલાઈ જશે! શું તમે આગળ વધવા માંગો છો?")) {
      try {
        const res = await window.api.backup.manualRestore()
        if (res.success) {
          alert("ડેટાબેઝ સફળતાપૂર્વક રીસ્ટોર થઈ ગયો છે! એપ્લિકેશનનો ડેટા અપડેટ થઈ ગયો છે.")
          window.location.reload()
        } else if (!res.canceled) {
          alert(`રીસ્ટોર નિષ્ફળ ગયો: ${res.error}`)
        }
      } catch (err) {
        alert(`ભૂલ આવી: ${err.message}`)
      }
    }
  }

  const formatBytes = (bytes) => {
    if (bytes === 0) return '૦ Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    const formatted = parseFloat((bytes / Math.pow(k, i)).toFixed(2))
    return toGujaratiDigits(`${formatted} ${sizes[i]}`)
  }

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">બેકઅપ સિસ્ટમ (Backup & Restore)</h1>
        <p className="text-sm text-muted-foreground mt-1">તમારા બધા હિસાબોનો ડેટા સુરક્ષિત રાખો અને રીસ્ટોર કરો</p>
      </div>

      {/* Main Backup Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Backup Card */}
        <div className="card-container flex flex-col justify-between space-y-6 border-t-4 border-t-emerald-500">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2 text-emerald-500">
              <FileDown className="w-5 h-5" /> બેકઅપ લો (Backup)
            </h3>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              તમારા ડેટાબેઝની સેફ્ટી માટે રોગચાળા વગેરેથી બચવા દરરોજ બેકઅપ લેવાની આદત રાખો. તમે ડેટાબેઝ ફાઈલને કમ્પ્યુટરમાં ગમે ત્યાં સેવ કરી શકો છો.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={handleCreateAutoBackup}
              disabled={loading}
              className="btn-primary flex items-center justify-center gap-2 flex-1 text-xs"
            >
              <Database className="w-4 h-4" />
              {loading ? 'પ્રોસેસિંગ...' : 'ઓટો બેકઅપ કરો'}
            </button>
            <button
              onClick={handleManualExport}
              className="btn-secondary flex items-center justify-center gap-2 flex-1 text-xs"
            >
              <FileDown className="w-4 h-4" />
              કસ્ટમ લોકેશન પર સેવ
            </button>
          </div>
        </div>

        {/* Restore Card */}
        <div className="card-container flex flex-col justify-between space-y-6 border-t-4 border-t-rose-500">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2 text-rose-500">
              <FileUp className="w-5 h-5" /> રીસ્ટોર કરો (Restore)
            </h3>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed text-rose-500/80">
              <AlertTriangle className="w-4 h-4 inline mr-1 text-rose-500" />
              સાવચેતી: રીસ્ટોર પ્રક્રિયાથી હાલનો બધો ડેટા ભૂંસાઈ જશે અને તમે પસંદ કરેલ બેકઅપ ફાઇલનો જ જુનો ડેટા એક્ટિવ થશે.
            </p>
          </div>
          <div>
            <button
              onClick={handleManualRestore}
              className="w-full px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-xs shadow-lg shadow-rose-900/10"
            >
              <FileUp className="w-4 h-4" />
              બેકઅપ ફાઇલ સિલેક્ટ કરી રીસ્ટોર કરો
            </button>
          </div>
        </div>
      </div>

      {/* Auto Backup List */}
      <div className="card-container space-y-4">
        <div className="flex justify-between items-center pb-2 border-b border-border">
          <h4 className="font-semibold text-sm flex items-center gap-2 text-primary">
            <ShieldCheck className="w-4 h-4" /> તાજેતરના ઓટો-બેકઅપ હિસ્ટ્રી (AppData/backups/)
          </h4>
          <button
            onClick={fetchBackups}
            className="p-1.5 hover:bg-secondary rounded text-muted-foreground transition-all"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-hidden rounded-lg border border-border/80">
          <div className="max-h-60 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-secondary/90 backdrop-blur-sm text-xs font-semibold text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3">તારીખ અને સમય (Backup Time)</th>
                  <th className="px-4 py-3">ફાઇલનું નામ (Filename)</th>
                  <th className="px-4 py-3 text-right">સાઈઝ (Size)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {backups.length > 0 ? (
                  backups.map((b, index) => (
                    <tr key={index} className="hover:bg-secondary/10 transition-colors">
                      <td className="px-4 py-3 font-medium text-muted-foreground flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-primary/75" />
                        {toGujaratiDigits(new Date(b.createdAt).toLocaleString())}
                      </td>
                      <td className="px-4 py-3 text-foreground font-mono truncate max-w-xs">{b.filename}</td>
                      <td className="px-4 py-3 text-right text-foreground font-medium">{formatBytes(b.size)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="3" className="px-4 py-8 text-center text-muted-foreground font-light">
                      હજુ સુધી કોઈ ઓટો બેકઅપ રેકોર્ડ્સ મળ્યા નથી.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
