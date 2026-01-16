import { ReactNode } from 'react';
import { AuthProvider } from '@/contexts/AuthContext';
import { AgentProvider } from '@/contexts/AgentContext';
import { ChatProvider } from '@/contexts/ChatContext';

interface AppProvidersProps {
    children: ReactNode;
}

export const AppProviders = ({ children }: AppProvidersProps) => {
    return (
        <AuthProvider>
            <AgentProvider>
                <ChatProvider>
                    {children}
                </ChatProvider>
            </AgentProvider>
        </AuthProvider>
    );
};
