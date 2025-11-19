import React, { useState } from 'react'

const Terminal = () => {
  const [cmd, setCmd] = useState('ls')
  const [args, setArgs] = useState('')
  const [out, setOut] = useState('')
  const [err, setErr] = useState('')
  const [code, setCode] = useState(null)
  const [cwd, setCwd] = useState('/Users/mohammadsameer/Desktop/College/Sem_6')

  const run = async () => {
    setOut(''); setErr(''); setCode(null);
    const payload = { cmd, args: args ? args.split(' ') : [], cwd }
    try {
      const res = await fetch('http://localhost:8000/api/terminal/run', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Command failed')
      setOut(data.stdout || '')
      setErr(data.stderr || '')
      setCode(data.code)
    } catch (e) {
      setErr(String(e))
    }
  }

  return (
    <div className="flex-1 p-6 space-y-4">
      <div className="glass p-4 rounded-xl space-y-3">
        <div className="flex gap-3">
          <input className="bg-dark-lighter border border-white/10 rounded px-2 py-1 flex-1" value={cwd} onChange={e=>setCwd(e.target.value)} placeholder="cwd" />
          <input className="bg-dark-lighter border border-white/10 rounded px-2 py-1 w-32" value={cmd} onChange={e=>setCmd(e.target.value)} placeholder="cmd" />
          <input className="bg-dark-lighter border border-white/10 rounded px-2 py-1 flex-1" value={args} onChange={e=>setArgs(e.target.value)} placeholder="args" />
          <button onClick={run} className="px-3 py-1 rounded bg-primary text-white">Run</button>
        </div>
        <div className="text-xs text-gray-400">Allowed: npm, python3, pip, git, ls, pwd</div>
      </div>
      <div className="glass rounded-xl p-4">
        <div className="text-sm text-gray-300">Exit code: {code === null ? '-' : code}</div>
        <pre className="mt-2 text-green-300 whitespace-pre-wrap">{out}</pre>
        <pre className="mt-2 text-red-300 whitespace-pre-wrap">{err}</pre>
      </div>
    </div>
  )
}

export default Terminal
