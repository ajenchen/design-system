import React from 'react'
import ReactDOM from 'react-dom/client'
import './globals.css'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TooltipProvider>
      <div className="min-h-screen bg-canvas text-foreground flex flex-col gap-[var(--layout-space-tight)] p-[var(--layout-space-loose)]">
        <h1 className="text-h3 font-bold">UI Playground</h1>
        <p className="text-fg-muted">請使用 Storybook 瀏覽元件：<code>npm run storybook</code></p>
      </div>
    </TooltipProvider>
  </React.StrictMode>,
)
