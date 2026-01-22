'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  Send,
  MessageCircle,
  X,
  Minimize2,
  Loader2,
  Sparkles,
  ChevronRight
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Agent ID from workflow.json
const AGENT_ID = "6971e8611d92f5e2dd22c49e"
const LYZR_API_KEY = import.meta.env.VITE_LYZR_API_KEY || ''

// TypeScript interfaces based on actual_response from test file
interface AgentResult {
  answer: string
  sources?: string[]
  confidence?: number
  follow_up_suggestions?: string[]
}

interface AgentResponse {
  status: 'success' | 'error'
  result: AgentResult
  metadata?: {
    agent_name?: string
    timestamp?: string
  }
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  suggestions?: string[]
  sources?: string[]
  confidence?: number
}

// Suggested starter questions
const STARTER_QUESTIONS = [
  "Pricing",
  "Features",
  "Getting Started"
]

// Call AI Agent function
async function callAIAgent(message: string): Promise<{ success: boolean; response?: AgentResponse; error?: string }> {
  try {
    const response = await fetch('https://agent-prod.studio.lyzr.ai/v3/inference/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': LYZR_API_KEY,
      },
      body: JSON.stringify({
        user_id: `user_${Date.now()}`,
        agent_id: AGENT_ID,
        message: message,
        session_id: `session_${Date.now()}`,
      }),
    })

    if (!response.ok) {
      return {
        success: false,
        error: `API request failed: ${response.status} ${response.statusText}`
      }
    }

    const data = await response.json()

    // Parse the response to extract the agent's message
    let agentResponse: AgentResponse

    if (data.response && typeof data.response === 'string') {
      // If response is a string, try to parse it
      try {
        agentResponse = JSON.parse(data.response)
      } catch {
        // If parsing fails, wrap it in our expected structure
        agentResponse = {
          status: 'success',
          result: {
            answer: data.response
          }
        }
      }
    } else if (data.response && typeof data.response === 'object') {
      // If response is already an object
      agentResponse = data.response as AgentResponse
    } else {
      // Fallback: use raw_response if available
      const rawResponse = data.raw_response || JSON.stringify(data)
      try {
        agentResponse = JSON.parse(rawResponse)
      } catch {
        agentResponse = {
          status: 'success',
          result: {
            answer: rawResponse
          }
        }
      }
    }

    return {
      success: true,
      response: agentResponse
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    }
  }
}

// Typing indicator component
function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-4 py-3 bg-blue-500 text-white rounded-2xl rounded-bl-sm max-w-[80px]">
      <div className="flex gap-1">
        <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
        <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
        <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
      </div>
    </div>
  )
}

// Confidence indicator component
function ConfidenceIndicator({ confidence }: { confidence?: number }) {
  if (!confidence) return null

  const percentage = Math.round(confidence * 100)
  const color = percentage >= 90 ? 'bg-green-500' : percentage >= 70 ? 'bg-yellow-500' : 'bg-orange-500'

  return (
    <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
      <div className="flex items-center gap-1">
        <div className="w-12 h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div className={cn("h-full rounded-full", color)} style={{ width: `${percentage}%` }}></div>
        </div>
        <span>{percentage}% confident</span>
      </div>
    </div>
  )
}

export default function Home() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollElement = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollElement) {
        scrollElement.scrollTop = scrollElement.scrollHeight
      }
    }
  }, [messages, isTyping])

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [isOpen])

  const handleSendMessage = async (text?: string) => {
    const messageText = text || inputValue.trim()
    if (!messageText || isLoading) return

    // Add user message
    const userMessage: Message = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: messageText,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)
    setIsTyping(true)

    // Simulate typing delay for better UX
    await new Promise(resolve => setTimeout(resolve, 800))

    try {
      const result = await callAIAgent(messageText)

      setIsTyping(false)

      if (result.success && result.response) {
        const agentMessage: Message = {
          id: `agent_${Date.now()}`,
          role: 'agent',
          content: result.response.result.answer,
          timestamp: new Date(),
          suggestions: result.response.result.follow_up_suggestions,
          sources: result.response.result.sources,
          confidence: result.response.result.confidence
        }

        setMessages(prev => [...prev, agentMessage])
      } else {
        // Error message
        const errorMessage: Message = {
          id: `agent_${Date.now()}`,
          role: 'agent',
          content: `I'm sorry, I encountered an error: ${result.error || 'Unknown error'}. Please try again.`,
          timestamp: new Date()
        }

        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      setIsTyping(false)

      const errorMessage: Message = {
        id: `agent_${Date.now()}`,
        role: 'agent',
        content: 'I apologize, but I\'m having trouble connecting right now. Please try again in a moment.',
        timestamp: new Date()
      }

      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleSuggestionClick = (suggestion: string) => {
    handleSendMessage(suggestion)
  }

  const handleStarterClick = (question: string) => {
    handleSendMessage(question)
  }

  // Chat widget (collapsed state)
  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50 group">
        <Button
          onClick={() => setIsOpen(true)}
          className="h-14 w-14 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 shadow-lg hover:shadow-xl transition-all duration-200 relative"
          size="icon"
        >
          <MessageCircle className="h-6 w-6 text-white" />
          <span className="absolute -top-1 -right-1 h-3 w-3 bg-green-500 rounded-full border-2 border-white animate-pulse"></span>
        </Button>

        {/* Tooltip */}
        <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none">
          Chat with us
          <div className="absolute top-full right-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
        </div>
      </div>
    )
  }

  // Chat interface (expanded state)
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col w-[400px] h-[600px] max-h-[calc(100vh-48px)] shadow-2xl rounded-2xl overflow-hidden bg-white border border-gray-200">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 border-2 border-white/30">
            <AvatarImage src="/agent-avatar.png" />
            <AvatarFallback className="bg-blue-800 text-white">CS</AvatarFallback>
          </Avatar>
          <div>
            <h3 className="font-semibold text-white text-sm">Customer Support</h3>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 bg-green-400 rounded-full"></div>
              <span className="text-xs text-blue-100">Online</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(false)}
            className="h-8 w-8 text-white hover:bg-white/20 rounded-lg"
          >
            <Minimize2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(false)}
            className="h-8 w-8 text-white hover:bg-white/20 rounded-lg"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Chat Area */}
      <ScrollArea ref={scrollAreaRef} className="flex-1 px-4 py-4 bg-gradient-to-b from-gray-50 to-white">
        {/* Welcome Message */}
        {messages.length === 0 && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Avatar className="h-8 w-8 mt-1">
                <AvatarImage src="/agent-avatar.png" />
                <AvatarFallback className="bg-blue-600 text-white text-xs">CS</AvatarFallback>
              </Avatar>

              <div className="flex-1 space-y-3">
                <div className="bg-white px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm border border-gray-100">
                  <p className="text-gray-800 text-sm leading-relaxed">
                    Hi there! 👋 How can I help you today?
                  </p>
                </div>

                {/* Starter Questions */}
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 px-1">Quick questions:</p>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_QUESTIONS.map((question, idx) => (
                      <Button
                        key={idx}
                        variant="outline"
                        size="sm"
                        onClick={() => handleStarterClick(question)}
                        className="text-xs bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 transition-colors duration-200"
                      >
                        {question}
                        <ChevronRight className="h-3 w-3 ml-1" />
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="space-y-4">
          {messages.map((message, idx) => (
            <div key={message.id}>
              {message.role === 'user' ? (
                // User message (right-aligned)
                <div className="flex justify-end">
                  <div className="max-w-[75%]">
                    <div className="bg-gray-200 text-gray-900 px-4 py-3 rounded-2xl rounded-tr-sm shadow-sm">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                    </div>
                    <p className="text-xs text-gray-400 mt-1 text-right">
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ) : (
                // Agent message (left-aligned)
                <div className="flex items-start gap-3">
                  <Avatar className="h-8 w-8 mt-1">
                    <AvatarImage src="/agent-avatar.png" />
                    <AvatarFallback className="bg-blue-600 text-white text-xs">CS</AvatarFallback>
                  </Avatar>

                  <div className="flex-1 max-w-[75%] space-y-3">
                    <div>
                      <div className="bg-blue-500 text-white px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm">
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                      </div>

                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs text-gray-400">
                          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        {message.confidence && <ConfidenceIndicator confidence={message.confidence} />}
                      </div>
                    </div>

                    {/* Sources */}
                    {message.sources && message.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {message.sources.map((source, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                            {source}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Follow-up Suggestions */}
                    {message.suggestions && message.suggestions.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs text-gray-500">Suggested follow-ups:</p>
                        <div className="flex flex-col gap-1.5">
                          {message.suggestions.map((suggestion, idx) => (
                            <Button
                              key={idx}
                              variant="outline"
                              size="sm"
                              onClick={() => handleSuggestionClick(suggestion)}
                              disabled={isLoading}
                              className="justify-start text-left text-xs h-auto py-2 px-3 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 transition-colors duration-200 whitespace-normal"
                            >
                              <Sparkles className="h-3 w-3 mr-2 flex-shrink-0" />
                              <span className="flex-1">{suggestion}</span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex items-start gap-3">
              <Avatar className="h-8 w-8 mt-1">
                <AvatarImage src="/agent-avatar.png" />
                <AvatarFallback className="bg-blue-600 text-white text-xs">CS</AvatarFallback>
              </Avatar>
              <TypingIndicator />
            </div>
          )}
        </div>
      </ScrollArea>

      <Separator />

      {/* Input Section */}
      <div className="p-4 bg-white">
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <Textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => {
                if (e.target.value.length <= 500) {
                  setInputValue(e.target.value)
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder="Type your question..."
              className="resize-none min-h-[44px] max-h-[120px] pr-12 rounded-xl border-gray-300 focus:border-blue-500 focus:ring-blue-500"
              rows={1}
              disabled={isLoading}
            />

            {/* Character Counter */}
            {inputValue.length > 0 && (
              <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                {inputValue.length}/500
              </div>
            )}
          </div>

          <Button
            onClick={() => handleSendMessage()}
            disabled={!inputValue.trim() || isLoading}
            className="h-11 w-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 shadow-sm transition-colors duration-200"
            size="icon"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 text-white animate-spin" />
            ) : (
              <Send className="h-5 w-5 text-white" />
            )}
          </Button>
        </div>

        <p className="text-xs text-gray-400 mt-2 text-center">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  )
}
