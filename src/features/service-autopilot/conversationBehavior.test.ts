import {expect,it} from 'vitest';
import {canPerformFollowupAction,nextConversationPrompt} from './conversationBehavior';
it('keeps first answers and failed investigations in the assistant without executing navigation',()=>{
 expect(canPerformFollowupAction([])).toBe(false);
 expect(canPerformFollowupAction([{run:{status:'fallback'}}])).toBe(false);
 expect(canPerformFollowupAction([{run:{status:'cancelled'}}])).toBe(false);
});
it('allows a validated action on a later turn after showing a completed answer',()=>{
 expect(canPerformFollowupAction([{run:{status:'completed'}}])).toBe(true);
});
it('asks for the next task in the response language',()=>{
 expect(nextConversationPrompt('English')).toBe('What would you like to do next?');
 expect(nextConversationPrompt('Hindi')).toContain('क्या');
 expect(nextConversationPrompt('Marathi')).toContain('पुढे');
 expect(nextConversationPrompt('Hinglish')).toContain('aage');
});
