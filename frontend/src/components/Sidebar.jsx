import React from 'react';
import { LayoutDashboard, BookOpen, MessageSquare, Settings, Code2, LogOut } from 'lucide-react';
import { cn } from '../lib/utils';

const Sidebar = ({ active, onSelect }) => {
    const menuItems = [
        { icon: MessageSquare, label: 'Chat' },
        { icon: LayoutDashboard, label: 'Files' },
        { icon: BookOpen, label: 'Terminal' },
        { icon: Code2, label: 'Notes' },
        { icon: Settings, label: 'Settings' },
    ];

    return (
        <div className="h-screen w-64 bg-dark-lighter border-r border-white/10 flex flex-col p-4">
            <div className="flex items-center gap-3 px-2 mb-8">
                <div className="w-8 h-8 bg-gradient-to-tr from-primary to-secondary rounded-lg flex items-center justify-center">
                    <Code2 className="text-white w-5 h-5" />
                </div>
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                    CodeMate
                </h1>
            </div>

            <div className="flex-1 space-y-2">
                {menuItems.map((item, index) => (
                    <button
                        key={index}
                        className={cn(
                            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group",
                            active === item.label
                                ? "bg-primary/10 text-primary border border-primary/20"
                                : "text-gray-400 hover:bg-white/5 hover:text-white"
                        )}
                        onClick={() => onSelect?.(item.label)}
                    >
                        <item.icon className={cn("w-5 h-5", active === item.label ? "text-primary" : "group-hover:text-white")} />
                        <span className="font-medium">{item.label}</span>
                    </button>
                ))}
            </div>

            <div className="mt-auto pt-4 border-t border-white/10">
                <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-400 hover:bg-red-500/10 hover:text-red-400 transition-colors">
                    <LogOut className="w-5 h-5" />
                    <span className="font-medium">Sign Out</span>
                </button>
            </div>
        </div>
    );
};

export default Sidebar;
