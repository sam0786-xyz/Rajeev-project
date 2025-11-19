import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import ChatInterface from './components/ChatInterface';
import Terminal from './components/Terminal';
import Files from './components/Files';
import Notes from './components/Notes';

function App() {
  const [active, setActive] = useState('Chat');
  return (
    <div className="flex h-screen bg-dark text-white overflow-hidden font-sans">
      <Sidebar active={active} onSelect={setActive} />
      {active === 'Chat' && <ChatInterface />}
      {active === 'Terminal' && <Terminal />}
      {active === 'Files' && <Files />}
      {active === 'Notes' && <Notes />}
    </div>
  );
}

export default App;
