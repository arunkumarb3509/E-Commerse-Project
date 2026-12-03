import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { Observable, firstValueFrom, isObservable } from 'rxjs';

export interface AiChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: Date;
}

export type AiChatHandler = (prompt: string, history: AiChatMessage[]) => Promise<string> | Observable<string>;

@Component({
  selector: 'app-ai-chat-widget',
  templateUrl: './ai-chat-widget.component.html',
  styleUrls: ['./ai-chat-widget.component.scss']
})
export class AiChatWidgetComponent {
  @Input() title = 'FashionFlair Assistant';
  @Input() subtitle = 'Shopping & Seller Support';
  @Input() backendHandler?: AiChatHandler;
  @Output() messageSubmitted = new EventEmitter<string>();

  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;

  isOpen = false;
  isMinimized = false;
  isExpanded = false;
  isTyping = false;
  draftMessage = '';

  messages: AiChatMessage[] = [
    {
      id: 'init-1',
      sender: 'assistant',
      text: 'Welcome to FashionFlair! This assistant interface is ready for live backend AI integration.',
      timestamp: new Date()
    }
  ];

  toggleOpen(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.isMinimized = false;
      this.scrollToBottom();
    }
  }

  toggleMinimize(): void {
    this.isMinimized = !this.isMinimized;
    if (!this.isMinimized) {
      this.scrollToBottom();
    }
  }

  toggleExpand(): void {
    this.isExpanded = !this.isExpanded;
    this.scrollToBottom();
  }

  closeWidget(): void {
    this.isOpen = false;
    this.isMinimized = false;
    this.isExpanded = false;
  }

  async sendMessage(): Promise<void> {
    const trimmed = this.draftMessage.trim();
    if (!trimmed || this.isTyping) {
      return;
    }

    const userMsg: AiChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: new Date()
    };

    this.messages.push(userMsg);
    this.draftMessage = '';
    this.messageSubmitted.emit(trimmed);
    this.scrollToBottom();

    if (!this.backendHandler) {
      this.messages.push({
        id: `sys-${Date.now()}`,
        sender: 'system',
        text: 'No AI backend endpoint is connected yet. Attach a backendHandler input or listen to messageSubmitted to stream live responses.',
        timestamp: new Date()
      });
      this.scrollToBottom();
      return;
    }

    this.isTyping = true;
    this.scrollToBottom();

    try {
      const result = this.backendHandler(trimmed, [...this.messages]);
      const reply = isObservable(result) ? await firstValueFrom(result) : await result;
      this.messages.push({
        id: `ast-${Date.now()}`,
        sender: 'assistant',
        text: reply || 'Empty response received from backend service.',
        timestamp: new Date()
      });
    } catch (err) {
      console.error('AI Chat backend error:', err);
      this.messages.push({
        id: `err-${Date.now()}`,
        sender: 'system',
        text: 'Unable to reach assistant service right now. Please try again later.',
        timestamp: new Date()
      });
    } finally {
      this.isTyping = false;
      this.scrollToBottom();
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.messagesContainer?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 30);
  }
}
