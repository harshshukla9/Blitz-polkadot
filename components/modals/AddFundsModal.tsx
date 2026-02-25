'use client'

import { useState } from 'react'
import { type Address } from 'viem'
import { toast } from 'react-toastify'

interface AddFundsModalProps {
  isOpen: boolean
  onClose: () => void
  embeddedAddress: Address | null
}

export function AddFundsModal({ isOpen, onClose, embeddedAddress }: AddFundsModalProps) {
  const [activeTab, setActiveTab] = useState<'transfer' | 'receive'>('transfer')
  const [copied, setCopied] = useState(false)

  if (!isOpen || !embeddedAddress) return null

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(embeddedAddress)}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(embeddedAddress)
      setCopied(true)
      toast.success('Wallet address copied')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Failed to copy wallet address')
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/70 z-50" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md max-h-[90vh] overflow-y-auto border-2 border-black rounded-lg shadow-[8px_8px_0px_#000] p-4 sm:p-6 bg-white">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg sm:text-xl font-bold text-black">Add funds to your counter wallet</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-[#0000ff]/10 transition-colors text-black border border-black"
            >
              X
            </button>
          </div>

          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setActiveTab('transfer')}
              className={`flex-1 py-2.5 sm:py-3 px-2 sm:px-4 rounded-md font-semibold text-xs sm:text-sm transition-all border-2 ${
                activeTab === 'transfer'
                  ? 'bg-[#0000ff] text-white border-black shadow-[3px_3px_0px_#000]'
                  : 'bg-white text-[#0000ff] border-black hover:bg-[#0000ff]/10'
              }`}
            >
              Transfer
            </button>
            <button
              onClick={() => setActiveTab('receive')}
              className={`flex-1 py-2.5 sm:py-3 px-2 sm:px-4 rounded-md font-semibold text-xs sm:text-sm transition-all border-2 ${
                activeTab === 'receive'
                  ? 'bg-[#0000ff] text-white border-black shadow-[3px_3px_0px_#000]'
                  : 'bg-white text-[#0000ff] border-black hover:bg-[#0000ff]/10'
              }`}
            >
              Receive
            </button>
          </div>

          <div className="space-y-4">
            {activeTab === 'transfer' ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-700">
                  Send ETH from your external wallet to this address on <span className="text-[#0000ff] font-semibold">Base Sepolia</span>.
                </p>

                <div className="bg-[#f8faff] border-2 border-black rounded-md p-4">
                  <p className="text-xs text-gray-600 mb-2">Your wallet address</p>
                  <div className="flex items-center justify-between gap-3">
                    <code className="text-sm text-black font-mono break-all flex-1">
                      {embeddedAddress}
                    </code>
                    <button
                      onClick={handleCopy}
                      className="shrink-0 px-2 py-1 rounded-md bg-[#0000ff] border-2 border-black text-white hover:bg-[#0000ff]/80 transition-colors"
                      title="Copy address"
                    >
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div className="bg-[#0000ff]/10 border-2 border-black rounded-md p-3">
                  <p className="text-xs text-black">
                    Only send on <strong>Base Sepolia</strong>. Sending from another network can result in lost funds.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-gray-700">
                  Scan this QR code to send ETH on <span className="text-[#0000ff] font-semibold">Base Sepolia</span>.
                </p>

                <div className="bg-white border-2 border-black rounded-md p-4 sm:p-6 flex items-center justify-center">
                  <img src={qrUrl} alt="Wallet QR code" className="w-40 h-40 sm:w-48 sm:h-48" />
                </div>

                <div className="bg-[#f8faff] border-2 border-black rounded-md p-3">
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-xs text-black font-mono break-all flex-1">
                      {embeddedAddress}
                    </code>
                    <button
                      onClick={handleCopy}
                      className="shrink-0 px-2 py-1 rounded-md bg-[#0000ff] border-2 border-black text-white hover:bg-[#0000ff]/80 transition-colors"
                    >
                      {copied ? 'Done' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div className="bg-[#0000ff]/10 border-2 border-black rounded-md p-3">
                  <p className="text-xs text-black">
                    Confirm network is <strong>Base Sepolia</strong> before transferring.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-black/20">
            <p className="text-xs text-gray-600 text-center">
              Protected by <span className="text-[#0000ff] font-semibold">Privy</span>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
