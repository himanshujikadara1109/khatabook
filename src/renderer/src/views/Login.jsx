import React, { useState } from 'react'
import { KeyRound, User, Lock, AlertCircle, ShieldAlert, Eye, EyeOff } from 'lucide-react'

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const user = await window.api.auth.login(username, password)
      if (user) {
        onLoginSuccess(user)
      } else {
        setError('ખોટો યુઝરનેમ અથવા પાસવર્ડ!')
      }
    } catch (err) {
      console.error(err)
      setError('કનેક્શન નિષ્ફળ ગયું!')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden px-4">
      {/* Decorative Background Elements */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl -z-10"></div>

      <div className="w-full max-w-md p-8 rounded-2xl border border-border bg-card shadow-2xl relative overflow-hidden transition-all">
        {/* Top Accent Line */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-primary/50 to-primary"></div>

        <div className="text-center mb-8">
          <div className="inline-flex p-3.5 bg-primary/10 text-primary rounded-xl mb-4 shadow-inner">
            <KeyRound className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Diamond Accounts Pro</h1>
          <p className="text-sm text-muted-foreground mt-2">સુરક્ષિત લૉગિન પેનલ</p>
        </div>

        {error && (
          <div className="flex items-center gap-3 p-4 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-sm mb-6 animate-shake">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
              <User className="w-4 h-4" /> યુઝરનેમ
            </label>
            <input
              type="text"
              required
              placeholder="Username દાખલ કરો"
              className="input-field"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
              <Lock className="w-4 h-4" /> પાસવર્ડ
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Password દાખલ કરો"
                className="input-field pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground focus:outline-none"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 btn-primary flex items-center justify-center gap-2"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin"></span>
            ) : (
              'લૉગિન કરો'
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-border/60 text-center">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground bg-secondary/30 p-3 rounded-lg">
            <ShieldAlert className="w-4 h-4 text-primary" />
            <span>Default Users: <b>admin</b>/admin અથવા <b>user</b>/user</span>
          </div>
        </div>
      </div>
    </div>
  )
}
