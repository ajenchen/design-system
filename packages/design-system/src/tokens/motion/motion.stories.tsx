import type { Meta, StoryObj } from '@storybook/react-vite'
import { useLayoutEffect, useRef, useState } from 'react'
import { DocTable, DocText, StoryLink, Td, TutorialPage, TutorialSection } from '@/design-system/stories-helpers/examples/tutorial-page'
import { MOTION_DELAY_PLAIN_MS, MOTION_DELAY_RICH_MS, MOTION_DELAY_CLOSE_MS, MOTION_DELAY_SKIP_MS } from '@/design-system/tokens/motion/motion'

const meta: Meta = {
  title: 'Design System/Tokens/Motion',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: '延遲決定多久後觸發，時長與速度曲線決定畫面怎麼動。文字提示和預覽卡等的時間不同，在「總覽」可以連到實際的提示和卡片比較。',
      },
    },
  },
}

export default meta
type Story = StoryObj

function MotionRow({ label, token, value }: { label: string; token: string; value?: string }) {
  const readout = useRef<HTMLSpanElement>(null)
  const [computed, setComputed] = useState('')
  useLayoutEffect(() => {
    if (value == null && readout.current) {
      setComputed(getComputedStyle(readout.current).getPropertyValue(token).trim())
    }
  }, [token, value])

  return (
    <tr>
      <Td>{label}</Td>
      <Td mono>{token}</Td>
      <Td mono><span ref={readout}>{value ?? (computed || '未定義')}</span></Td>
    </tr>
  )
}

export const Overview: Story = {
  name: '總覽',
  render: () => (
    <TutorialPage>
      <TutorialSection title="等多久才顯示或關閉">
        <DocTable aria-label="等多久才顯示或關閉">
          <tbody>
            <MotionRow label="顯示文字提示" token="MOTION_DELAY_PLAIN_MS" value={`${MOTION_DELAY_PLAIN_MS}ms`} />
            <MotionRow label="顯示預覽卡" token="MOTION_DELAY_RICH_MS" value={`${MOTION_DELAY_RICH_MS}ms`} />
            <MotionRow label="移出預覽卡後，等一會再關閉" token="MOTION_DELAY_CLOSE_MS" value={`${MOTION_DELAY_CLOSE_MS}ms`} />
            <MotionRow label="文字提示關閉後，這段時間內移到下一個提示可立即顯示" token="MOTION_DELAY_SKIP_MS" value={`${MOTION_DELAY_SKIP_MS}ms`} />
          </tbody>
        </DocTable>
        <DocText>想比較兩種等待，先快速滑過再停下來，試試<StoryLink kind="Design System/Components/Tooltip/展示" name="基本用法">文字提示</StoryLink>和<StoryLink kind="Design System/Components/ProfileCard/展示" name="懸停展開 ProfileCard">人員名片</StoryLink>。用鍵盤移到按鈕時，文字提示不用等。</DocText>
      </TutorialSection>
      <TutorialSection title="動畫持續多久">
        <DocTable aria-label="動畫持續多久">
          <tbody>
            <MotionRow label="提示、選單等小浮層進出" token="--motion-duration-overlay" />
            <MotionRow label="樹狀清單或摺疊區塊展開與收合" token="--motion-duration-disclosure" />
            <MotionRow label="對話框、側板進出或對話框變寬" token="--motion-duration-surface" />
          </tbody>
        </DocTable>
        <DocText>系統開啟「減少動態」時，略過這些動畫。滑過時的底色、字色和外框直接切換，不加動畫。</DocText>
      </TutorialSection>
      <TutorialSection title="速度怎麼變">
        <DocTable aria-label="速度怎麼變">
          <tbody>
            <MotionRow label="進場時先快後慢" token="--motion-easing-enter" />
            <MotionRow label="離場時加速" token="--motion-easing-exit" />
            <MotionRow label="原地展開或調整寬度時，起步和結束都較慢" token="--motion-easing-standard" />
          </tbody>
        </DocTable>
      </TutorialSection>
    </TutorialPage>
  ),
}
