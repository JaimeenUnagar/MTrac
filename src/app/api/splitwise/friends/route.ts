import { NextResponse } from 'next/server';
import { SplitwiseClient } from '@/lib/splitwise';

export async function POST(req: Request) {
    try {
        const { apiKey } = await req.json();
        if (!apiKey) return NextResponse.json({ error: 'API Key is required' }, { status: 400 });

        const client = new SplitwiseClient(apiKey);
        const friends = await client.getFriends();

        return NextResponse.json(friends);
    } catch (error: any) {
        console.error('Friends fetch error:', error);
        return NextResponse.json({ error: 'Failed to fetch friends' }, { status: 500 });
    }
}
