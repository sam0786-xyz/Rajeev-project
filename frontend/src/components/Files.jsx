import React, { useState } from 'react'

const Files = () => {
  const [path, setPath] = useState('/Users/mohammadsameer/Desktop/College/Sem_6')
  const [items, setItems] = useState([])
  const [filePath, setFilePath] = useState('')
  const [content, setContent] = useState('')

  const list = async () => {
    try {
      const res = await fetch(`http://localhost:8000/api/files/list?path=${encodeURIComponent(path)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'List failed')
      setItems(data.items || [])
    } catch {
      setItems([])
    }
  }

  const read = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/files/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: filePath }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Read failed')
      setContent(data.content || '')
    } catch (err) {
      setContent(String(err))
    }
  }

  return (
    <div className="flex-1 p-6 grid grid-cols-2 gap-4">
      <div className="glass p-4 rounded-xl space-y-3">
        <div className="flex gap-2">
          <input className="bg-dark-lighter border border-white/10 rounded px-2 py-1 flex-1" value={path} onChange={e=>setPath(e.target.value)} />
          <button onClick={list} className="px-3 py-1 rounded bg-primary text-white">List</button>
        </div>
        <ul className="text-sm text-gray-200 max-h-80 overflow-y-auto">
          {items.map((it, idx) => (
            <li key={idx} className="py-1 border-b border-white/5">{it}</li>
          ))}
        </ul>
      </div>
      <div className="glass p-4 rounded-xl space-y-3">
        <div className="flex gap-2">
          <input className="bg-dark-lighter border border-white/10 rounded px-2 py-1 flex-1" value={filePath} onChange={e=>setFilePath(e.target.value)} placeholder="absolute file path" />
          <button onClick={read} className="px-3 py-1 rounded bg-primary text-white">Read</button>
        </div>
        <pre className="text-gray-200 whitespace-pre-wrap max-h-96 overflow-y-auto">{content}</pre>
      </div>
    </div>
  )
}

export default Files
