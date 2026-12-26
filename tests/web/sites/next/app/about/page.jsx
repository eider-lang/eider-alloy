'use client'
import { useEffect } from 'react'

export default function About() {
  useEffect(() => { import('../../shared/check.js') }, [])
  return <h1 id="title">About</h1>
}
