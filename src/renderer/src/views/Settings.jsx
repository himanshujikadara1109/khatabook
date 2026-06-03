import React, { useEffect, useState } from 'react'
import { 
  Building, LayoutGrid, Palette, Type, Calendar, Users, 
  UserPlus, Shield, Trash2, KeyRound, Save, Check
} from 'lucide-react'
import { getVikramSamvatDetails, formatEnglishDateGujarati, toGujaratiDigits } from '../utils/gujaratiCalendar'

export default function Settings({ currentUser, onSettingsChange }) {
  // Tabs: 'company', 'branding', 'users', 'calendar'
  const [activeTab, setActiveTab] = useState('company')
  const [settings, setSettings] = useState({
    company_name: '',
    address: '',
    phone: '',
    email: '',
    theme: 'dark',
    gujarati_font: 'Noto Sans Gujarati'
  })

  // User Management state
  const [usersList, setUsersList] = useState([])
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState('user')
  const [userMsg, setUserMsg] = useState('')
  const [savedSuccess, setSavedSuccess] = useState(false)

  // Live Gujarati Calendar State
  const [liveCal, setLiveCal] = useState({ vsYear: '', month: '', tithi: '', formatted: '' })
  const [liveEng, setLiveEng] = useState('')

  const fetchSettings = async () => {
    try {
      const data = await window.api.settings.getAll()
      setSettings(data)
    } catch (err) {
      console.error(err)
    }
  }

  const fetchUsers = async () => {
    if (currentUser.role !== 'admin') return
    try {
      const list = await window.api.auth.getUsers()
      setUsersList(list)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchSettings()
    fetchUsers()

    // Setup live calendar update
    const updateCal = () => {
      const now = new Date()
      setLiveCal(getVikramSamvatDetails(now))
      setLiveEng(formatEnglishDateGujarati(now))
    }
    updateCal()
    const timer = setInterval(updateCal, 60000) // Update every minute
    return () => clearInterval(timer)
  }, [])

  const handleSettingChange = (key, val) => {
    setSettings(prev => ({
      ...prev,
      [key]: val
    }))
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    try {
      await window.api.settings.setMany(settings)
      setSavedSuccess(true)
      setTimeout(() => setSavedSuccess(false), 3000)
      
      // Notify layout and update HTML class for theme
      onSettingsChange(settings)
    } catch (err) {
      alert(`ભૂલ આવી: ${err.message}`)
    }
  }

  const handleCreateUser = async (e) => {
    e.preventDefault()
    setUserMsg('')
    try {
      const res = await window.api.auth.addUser(newUsername, newPassword, newRole)
      if (res.success) {
        setUserMsg('નવો યુઝર સફળતાપૂર્વક ઉમેરાઈ ગયો છે!')
        setNewUsername('')
        setNewPassword('')
        fetchUsers()
      } else {
        setUserMsg(`નિષ્ફળ: ${res.error}`)
      }
    } catch (err) {
      setUserMsg(`ભૂલ: ${err.message}`)
    }
  }

  const handleDeleteUser = async (id, name) => {
    if (currentUser.username === name) {
      alert('તમે તમારો પોતાનો ચાલુ એકાઉન્ટ ડીલીટ ના કરી શકો!')
      return
    }
    if (confirm(`શું તમે ખરેખર યુઝર "${name}" ને ડીલીટ કરવા માંગો છો?`)) {
      try {
        await window.api.auth.deleteUser(id)
        fetchUsers()
      } catch (err) {
        console.error(err)
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">સેટિંગ્સ અને કસ્ટમાઇઝેશન (Settings)</h1>
        <p className="text-sm text-muted-foreground mt-1">કંપની વિગતો, થીમ, ગુજરાતી સપોર્ટ અને યુઝર મેનેજમેન્ટ</p>
      </div>

      {/* Tabs Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar Tabs */}
        <div className="space-y-1 bg-card border border-border/80 p-3 rounded-xl h-fit">
          <button
            onClick={() => setActiveTab('company')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg text-left transition-colors ${activeTab === 'company' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary/40'}`}
          >
            <Building className="w-4 h-4" /> કંપની પ્રોફાઇલ
          </button>
          <button
            onClick={() => setActiveTab('branding')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg text-left transition-colors ${activeTab === 'branding' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary/40'}`}
          >
            <Palette className="w-4 h-4" /> બ્રાન્ડિંગ અને થીમ
          </button>
          <button
            onClick={() => setActiveTab('calendar')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg text-left transition-colors ${activeTab === 'calendar' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary/40'}`}
          >
            <Calendar className="w-4 h-4" /> ગુજરાતી કેલેન્ડર
          </button>
          {currentUser.role === 'admin' && (
            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg text-left transition-colors ${activeTab === 'users' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary/40'}`}
            >
              <Users className="w-4 h-4" /> યુઝર પરમિશન
            </button>
          )}
        </div>

        {/* Tab Contents */}
        <div className="lg:col-span-3">
          {/* Tab 1: Company Profile */}
          {activeTab === 'company' && (
            <div className="card-container">
              <h3 className="font-bold text-lg border-b border-border pb-3 mb-5 flex items-center gap-2">
                <Building className="w-5 h-5 text-primary" /> કંપની પ્રોફાઇલ સેટિંગ્સ
              </h3>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">પેઢી / પેઢીનું નામ (Company Name)</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.company_name}
                      onChange={(e) => handleSettingChange('company_name', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">સંપર્ક નંબર (Phone)</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.phone}
                      onChange={(e) => handleSettingChange('phone', e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">ઇમેઇલ (Email)</label>
                    <input
                      type="email"
                      className="input-field"
                      value={settings.email}
                      onChange={(e) => handleSettingChange('email', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">સરનામું (Address)</label>
                    <input
                      type="text"
                      className="input-field"
                      value={settings.address}
                      onChange={(e) => handleSettingChange('address', e.target.value)}
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center gap-4">
                  <button type="submit" className="btn-primary flex items-center gap-2 text-xs py-2 px-4">
                    {savedSuccess ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                    {savedSuccess ? 'સેવ થઈ ગયું!' : 'માહિતી સાચવો'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Tab 2: Branding & Theme */}
          {activeTab === 'branding' && (
            <div className="card-container space-y-6">
              <h3 className="font-bold text-lg border-b border-border pb-3 flex items-center gap-2">
                <Palette className="w-5 h-5 text-primary" /> બ્રાન્ડિંગ અને દેખાવ
              </h3>
              <form onSubmit={handleSaveSettings} className="space-y-6">
                {/* Theme Selector */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 uppercase">
                    <Palette className="w-4 h-4" /> ડિસ્પ્લે થીમ (Theme)
                  </h4>
                  <div className="grid grid-cols-2 gap-3 max-w-sm">
                    <button
                      type="button"
                      onClick={() => handleSettingChange('theme', 'light')}
                      className={`px-4 py-3 rounded-lg border text-sm font-semibold flex items-center justify-center transition-all ${settings.theme === 'light' ? 'bg-primary/10 border-primary text-primary' : 'bg-secondary/40 border-border text-muted-foreground hover:bg-secondary/80'}`}
                    >
                      Light (લાઇટ મોડ)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSettingChange('theme', 'dark')}
                      className={`px-4 py-3 rounded-lg border text-sm font-semibold flex items-center justify-center transition-all ${settings.theme === 'dark' ? 'bg-primary/10 border-primary text-primary' : 'bg-secondary/40 border-border text-muted-foreground hover:bg-secondary/80'}`}
                    >
                      Dark (ડાર્ક મોડ)
                    </button>
                  </div>
                </div>

                {/* Font Selector */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 uppercase">
                    <Type className="w-4 h-4" /> ગુજરાતી પ્રિન્ટિંગ ફોન્ટ (Gujarati Font)
                  </h4>
                  <select
                    className="input-field max-w-sm"
                    value={settings.gujarati_font}
                    onChange={(e) => handleSettingChange('gujarati_font', e.target.value)}
                  >
                    <option value="Anek Gujarati">Anek Gujarati (અનેક ગુજરાતી સ્લીક)</option>
                    <option value="Noto Sans Gujarati">Noto Sans Gujarati (ગુજરાતી સ્ટાન્ડર્ડ)</option>
                    <option value="Shruti">Shruti (વિન્ડોઝ ડિફોલ્ટ)</option>
                    <option value="Nirmala UI">Nirmala UI (ક્લીન સપોર્ટ)</option>
                  </select>

                  <div className="p-4 bg-secondary/30 rounded-lg max-w-lg mt-3 border border-border">
                    <p className="text-xs text-muted-foreground mb-1 font-bold">ફોન્ટ પ્રીવ્યુ (Font Preview):</p>
                    <p 
                      style={{ fontFamily: `"${settings.gujarati_font}"` }}
                      className="text-lg text-foreground font-medium"
                    >
                      ૧ ૨ ૩ ૪ ૫ - શ્રી ગણેશાય નમઃ - ડાયમંડ એકાઉન્ટ પ્રો પ્લેટફોર્મ
                    </p>
                  </div>
                </div>

                <div className="pt-2">
                  <button type="submit" className="btn-primary flex items-center gap-2 text-xs py-2 px-4">
                    {savedSuccess ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                    {savedSuccess ? 'સેવ થઈ ગયું!' : 'બ્રાન્ડિંગ સેટિંગ્સ સેવ કરો'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Tab 3: Gujarati Calendar Details */}
          {activeTab === 'calendar' && (
            <div className="card-container space-y-6">
              <h3 className="font-bold text-lg border-b border-border pb-3 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" /> લાઈવ ગુજરાતી કેલેન્ડર પંચાંગ
              </h3>

              {/* Large Display widget */}
              <div className="p-8 rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border border-primary/20 text-center max-w-xl mx-auto space-y-4 shadow-inner">
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">આજનો દિવસ અને પંચાંગ વિગત</p>
                
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-foreground">{liveEng}</h2>
                  <p className="text-sm text-muted-foreground">ગ્રેગોરિયન તારીખ</p>
                </div>

                <hr className="w-16 border-primary/30 mx-auto" />

                <div className="space-y-1.5">
                  <h2 className="text-2xl font-bold text-primary font-gujarati">{liveCal.formatted}</h2>
                  <div className="flex justify-center gap-4 text-xs text-muted-foreground mt-2">
                    <span>વર્ષ: ૨૦૮૨ (VS)</span>
                    <span>•</span>
                    <span>માસ: {liveCal.month}</span>
                    <span>•</span>
                    <span>તિથિ: {liveCal.tithi}</span>
                  </div>
                </div>
              </div>

              <div className="text-xs text-muted-foreground leading-relaxed p-4 bg-secondary/30 rounded-lg">
                <p className="font-semibold text-foreground mb-1">વિક્રમ સંવત તારીખ સિદ્ધાંત:</p>
                <p>
                  ગુજરાતમાં વિક્રમ સંવત વર્ષનો પ્રારંભ કાર્તિક સુદ ૧ (દિવાળી પછીના બેસતા વર્ષ) થી થાય છે. આ સોફ્ટવેર કમ્પ્યુટરની તારીખનો ઉપયોગ કરીને ચાલુ હિસાબી તારીખના આધારે સાચો વિક્રમ સંવત વર્ષ અને હિન્દુ પંચાંગ માસ ગણતરી કરી ડેશબોર્ડ અને બિલિંગમાં ઓટોમેટિકલી સેટ કરે છે.
                </p>
              </div>
            </div>
          )}

          {/* Tab 4: User Permission & Role Management */}
          {activeTab === 'users' && currentUser.role === 'admin' && (
            <div className="space-y-6">
              {/* Add New User */}
              <div className="card-container">
                <h3 className="font-bold text-lg border-b border-border pb-3 mb-4 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-primary" /> નવો યુઝર ઉમેરો (Add Account)
                </h3>
                
                {userMsg && (
                  <div className="p-3 bg-primary/10 border border-primary/20 text-primary rounded-lg text-xs mb-4">
                    {userMsg}
                  </div>
                )}

                <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">યુઝરનેમ (Username)</label>
                    <input
                      type="text"
                      required
                      placeholder="યુઝરનેમ લખો"
                      className="input-field py-1.5 text-xs"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">પાસવર્ડ (Password)</label>
                    <input
                      type="password"
                      required
                      placeholder="પાસવર્ડ લખો"
                      className="input-field py-1.5 text-xs"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">ભૂમિકા (Role Role)</label>
                    <select
                      className="input-field py-1.5 text-xs"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                    >
                      <option value="user">User (લિમીટેડ એક્સેસ)</option>
                      <option value="admin">Admin (ફુલ એક્સેસ)</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-primary text-xs py-2 flex items-center justify-center gap-1.5">
                    <UserPlus className="w-4 h-4" /> યુઝર બનાવો
                  </button>
                </form>
              </div>

              {/* Users Directory */}
              <div className="card-container">
                <h4 className="font-semibold text-sm mb-4 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-primary" /> સિસ્ટમ યુઝર્સ લિસ્ટ
                </h4>
                
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-secondary/40 border-b border-border text-xs font-semibold text-muted-foreground">
                        <th className="px-4 py-3">યુઝરનેમ (Username)</th>
                        <th className="px-4 py-3">રોલ (Role)</th>
                        <th className="px-4 py-3 text-center">એક્શન (Action)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-xs">
                      {usersList.map((u) => (
                        <tr key={u.id} className="hover:bg-secondary/10 transition-colors">
                          <td className="px-4 py-3 font-semibold text-foreground">{u.username}</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium ${u.role === 'admin' ? 'bg-primary/10 text-primary' : 'bg-secondary text-secondary-foreground'}`}>
                              <Shield className="w-3 h-3" />
                              {u.role === 'admin' ? 'Admin (ફુલ એક્સેસ)' : 'User (મર્યાદિત એક્સેસ)'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => handleDeleteUser(u.id, u.username)}
                              className="p-1 hover:bg-rose-500/10 text-rose-500 rounded transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
