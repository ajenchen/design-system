/**
 * @internal — 「children 裡實際有哪幾個子項」的唯一判法(2026-12-22)。
 *
 * `React.Children.toArray` 會丟掉 `false` / `null` / `undefined`,但把 Fragment 當成一個子項;`React.Children.count` 連 `false` 都算一個。
 * 容器靠子項做決定時(哪些是自己的項目、有沒有子項、第幾個)兩種都會錯:用 Fragment 包的項目整段看不到、條件渲染沒成立的子項被當成有。
 * 這裡把 Fragment 遞迴攤平,其餘照 toArray 的順序與 key(攤平出來的 key 帶上層的 key,不同 Fragment 裡的同名 key 不相撞)。
 */

import * as React from 'react'

export function flattenChildren(children: React.ReactNode): Exclude<React.ReactNode, boolean | null | undefined>[] {
  return React.Children.toArray(children).flatMap((child) =>
    React.isValidElement<{ children?: React.ReactNode }>(child) && child.type === React.Fragment
      ? flattenChildren(child.props.children).map((inner) => (React.isValidElement(inner) ? React.cloneElement(inner, { key: `${child.key}/${inner.key}` }) : inner))
      : [child])
}
