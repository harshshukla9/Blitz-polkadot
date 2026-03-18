'use client'

import { useState } from 'react'
import { type Address, isAddress, parseEther, formatEther } from 'viem'
import { toast } from 'react-toastify'

interface WithdrawModalProps {
  isOpen: boolean
  onClose: () => void
  walletAddress: Address | null
  currentBalance: bigint
  onWithdraw: (toAddress: Address, amount: bigint) => Promise<void>
}

export function WithdrawModal({
  isOpen,
  onClose,
  walletAddress,
  currentBalance,
  onWithdraw,
}: WithdrawModalProps) {
  const [toAddress, setToAddress] = useState('')
  const [amount, setAmount] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  if (!isOpen || !walletAddress) return null

  const balanceInPAS = parseFloat(formatEther(currentBalance))
  const amountNum = parseFloat(amount || '0')

  const resetAndClose = () => {
    if (isLoading) return
    setToAddress('')
    setAmount('')
    setSuccess(false)
    onClose()
  }

  const handleWithdraw = async () => {
    if (!toAddress) {
      toast.error('Please enter a wallet address')
      return
    }
    if (!isAddress(toAddress)) {
      toast.error('Invalid wallet address')
      return
    }
    if (!amount || amountNum <= 0) {
      toast.error('Please enter a valid amount')
      return
    }

    const gasBuffer = 0.001
    if (amountNum > balanceInPAS - gasBuffer) {
      toast.error(`Amount exceeds balance (minus ${gasBuffer} PAS for gas)`)
      return
    }

    setIsLoading(true)
    try {
      await toast.promise(onWithdraw(toAddress as Address, parseEther(amount)), {
        pending: 'Submitting withdrawal transaction...',
        success: 'Withdrawal successful',
        error: {
          render({ data }) {
            if (data instanceof Error) return data.message
            return 'Failed to withdraw. Please try again.'
          },
        },
      })
      setSuccess(true)
      setTimeout(() => resetAndClose(), 1500)
    } catch {
      // toast.promise handles user-visible errors
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/70 z-50" onClick={resetAndClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md max-h-[90vh] overflow-y-auto border-2 border-black rounded-lg shadow-[8px_8px_0px_#000] p-4 sm:p-6 bg-white">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-black">Withdraw</h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                Withdraw funds to another wallet address
              </p>
            </div>
            <button
              onClick={resetAndClose}
              disabled={isLoading}
              className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-[#E6007A]/10 transition-colors disabled:opacity-50 text-black border border-black"
            >
              X
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-black mb-2">
                Wallet Address
              </label>
              <input
                type="text"
                value={toAddress}
                onChange={(e) => setToAddress(e.target.value)}
                placeholder="0x..."
                disabled={isLoading || success}
                className="w-full px-4 py-3 bg-white border-2 border-black rounded-md text-black placeholder-gray-500 focus:border-[#E6007A] focus:outline-none disabled:opacity-50 font-mono text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-semibold text-black">
                  Amount
                </label>
                <span className="text-xs text-gray-600">
                  Balance: <span className="text-[#E6007A] font-semibold">{balanceInPAS.toFixed(4)} PAS</span>
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.0"
                  step="0.0001"
                  min="0"
                  max={balanceInPAS}
                  disabled={isLoading || success}
                  className="w-full px-4 py-3 bg-white border-2 border-black rounded-md text-black placeholder-gray-500 focus:border-[#E6007A] focus:outline-none disabled:opacity-50 pr-16"
                />
                <button
                  onClick={() => setAmount(Math.max(balanceInPAS - 0.001, 0).toFixed(4))}
                  disabled={isLoading || success}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#E6007A] hover:text-[#E6007A]/80 transition-colors disabled:opacity-50"
                >
                  MAX
                </button>
              </div>
            </div>

            {success && (
              <div className="bg-[#E6007A]/10 border-2 border-black rounded-md p-3">
                <p className="text-sm text-black font-semibold">Withdrawal successful</p>
              </div>
            )}

            <button
              onClick={handleWithdraw}
              disabled={isLoading || success || !toAddress || !amount}
              className="w-full py-4 bg-[#E6007A] border-2 border-black rounded-md text-white font-bold text-lg hover:bg-[#E6007A]/80 transition-all shadow-[3px_3px_0px_#000] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Processing...' : success ? 'Success' : 'Withdraw'}
            </button>

                <div className="bg-[#E6007A]/10 border-2 border-black rounded-md p-3">
                <p className="text-xs text-black">
                Withdrawals are sent on <strong>Polkadot EVM Testnet</strong>. A small amount (~0.001 PAS) is reserved for gas.
                </p>
                </div>
          </div>
        </div>
      </div>
    </>
  )
}
