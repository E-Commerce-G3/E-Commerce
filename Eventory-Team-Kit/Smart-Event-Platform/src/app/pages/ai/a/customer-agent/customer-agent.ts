// AI customer agent page (Agent B, 2026-12-10): /ai/agent.
import { Component } from '@angular/core';
import { UiPageHeader } from '../../../../shared/ui';
import { CustomerAgentChat } from './agent-chat';

@Component({
  selector: 'app-customer-agent-page',
  imports: [CustomerAgentChat, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Eventory agent" description="Say what you need done: book a service, venue or catering, rent or buy equipment, create an event or cancel a booking. The agent asks for anything missing and does it only after you confirm.">
        <span headerMeta class="eyebrow">AI · Acts for you after you confirm</span>
      </ui-page-header>
      <app-customer-agent-chat class="chat" />
    </div>
  `,
  styles: `.chat { display: block; block-size: min(72vh, 760px); }`,
})
export class CustomerAgentPage {}
