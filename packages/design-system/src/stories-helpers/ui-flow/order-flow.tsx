// @story-baseline-allow: 只給流程畫布與 Dev Mode 自動檢查用的最小原型,不是給人看的範例,沒有可對照的範例(複查 2026-12-22)
// 只給流程畫布與 Dev Mode 自動檢查用的最小原型。涵蓋取景容易出錯的情況：
// 滑過才出現的操作、離開欄位才驗證的表單、要留在畫面上的通知、同一畫面分出三條支線、回到同一畫面的兩個操作。
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/design-system/components/Button/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/design-system/components/Dialog/dialog'
import { Field, FieldError, FieldLabel } from '@/design-system/components/Field/field'
import { Input } from '@/design-system/components/Input/input'
import { Tag } from '@/design-system/components/Tag/tag'
import { Toaster, toast } from '@/design-system/components/Toast/toast'

const orders = ['A-1024', 'A-1025']

/** 產品自己包的一層。Dev Mode 要認出裡面的公開元件，不能把這一層當成設計系統元件。 */
function OrderAction({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button variant="text" size="sm" iconOnly startIcon={Trash2} aria-label={label} onClick={onClick} />
}

export function OrderFlow() {
  const [open, setOpen] = useState(false)
  const [archive, setArchive] = useState('')
  const [name, setName] = useState('')
  const [left, setLeft] = useState(false)
  const close = () => {
    setOpen(false)
    setName('')
    setLeft(false)
  }
  return (
    <main className="flex flex-col gap-[var(--layout-space-loose)] p-[var(--layout-space-loose)]">
      <Toaster />
      <header className="flex items-center justify-between">
        <h1 className="text-h4">訂單</h1>
        <Button variant="primary" startIcon={Plus} onClick={() => setOpen(true)}>
          新增訂單
        </Button>
      </header>
      <ul aria-label="訂單清單">
        {orders.map((order) => (
          <li key={order} className="group flex items-center gap-[var(--layout-space-tight)] border-b border-divider py-3">
            <span>{order}</span>
            <Tag>處理中</Tag>
            <span className="ml-auto opacity-0 group-hover:opacity-100">
              <OrderAction label={'封存 ' + order} onClick={() => setArchive(order)} />
            </span>
          </li>
        ))}
      </ul>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent height="hug">
          <DialogHeader>
            <DialogTitle>新增訂單</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Field required invalid={left && !name}>
              <FieldLabel>訂單名稱</FieldLabel>
              <Input value={name} onChange={(event) => setName(event.target.value)} onBlur={() => setLeft(true)} />
              {left && !name && <FieldError>請輸入訂單名稱</FieldError>}
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button variant="tertiary" onClick={close}>
              取消
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                close()
                toast({ title: '已儲存訂單' })
              }}
            >
              儲存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!archive} onOpenChange={() => setArchive('')}>
        <DialogContent height="hug">
          <DialogHeader>
            <DialogTitle>封存 {archive}</DialogTitle>
          </DialogHeader>
          <DialogBody>封存後仍可在歷史紀錄查看。</DialogBody>
        </DialogContent>
      </Dialog>
    </main>
  )
}
