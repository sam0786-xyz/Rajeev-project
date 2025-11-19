import React, { useState } from 'react'

const Notes = () => {
  const [notes, setNotes] = useState([])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')

  const load = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/memory/notes')
      const data = await res.json()
      setNotes(data.notes || [])
    } catch { /* ignore */ }
  }

  const add = async () => {
    if (!title.trim() || !content.trim()) return
    try {
      const res = await fetch('http://localhost:8000/api/memory/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, content }) })
      await res.json()
      setTitle(''); setContent('');
      load()
    } catch { /* ignore */ }
  }

  return (
    <div className="flex-1 p-6 grid grid-cols-2 gap-4">
      <div className="glass p-4 rounded-xl space-y-3">
        <input className="bg-dark-lighter border border-white/10 rounded px-2 py-1 w-full" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title" />
        <textarea className="bg-dark-lighter border border-white/10 rounded px-2 py-1 w-full h-40" value={content} onChange={e=>setContent(e.target.value)} placeholder="Content" />
        <button onClick={add} className="px-3 py-1 rounded bg-primary text-white">Add note</button>
        <div className="text-xs text-gray-400">Notes are added to memory (searchable context).</div>
      </div>
      <div className="glass p-4 rounded-xl space-y-3">
        <h3 className="text-lg font-semibold">Notes</h3>
        <button onClick={load} className="px-3 py-1 rounded bg-primary/20 text-white">Refresh</button>
        <ul className="text-sm text-gray-200 max-h-96 overflow-y-auto">
          {notes.map(n => (
            <li key={n.id} className="py-2 border-b border-white/5">
              <div className="font-medium">{n.title}</div>
              <div className="text-gray-300 whitespace-pre-wrap">{n.content}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default Notes
