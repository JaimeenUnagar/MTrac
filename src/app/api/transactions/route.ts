import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { SplitwiseClient } from '@/lib/splitwise';

export async function GET() {
    try {
        const transactions = await prisma.transaction.findMany({
            include: { entity: true },
            orderBy: { date: 'desc' }
        });
        return NextResponse.json(transactions);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const {
            title, amount, date, category, source, entityId, type,
            postToSplitwise, splitwiseApiKey, groupId, friendId, friendEmail, friendPhone, currency, splitStrategy
        } = body;

        const parsedAmount = parseFloat(amount);
        if (isNaN(parsedAmount)) {
            return NextResponse.json({ error: 'Please enter a valid numeric amount' }, { status: 400 });
        }

        let localAmount = parsedAmount;
        let externalId = null;
        let finalGroupName = null;

        // Handle Splitwise Creation
        if (postToSplitwise && splitwiseApiKey) {
            const client = new SplitwiseClient(splitwiseApiKey);

            const payload: any = {
                description: title,
                cost: parsedAmount.toFixed(2),
                date: new Date(date).toISOString(),
                currency_code: currency || 'USD',
                splitStrategy: splitStrategy,
                friendEmail: friendEmail,
                friendPhone: friendPhone
            };

            let localAmount = parsedAmount;

            if (groupId && groupId !== '0') {
                payload.group_id = groupId;
            } else if (friendId || friendEmail || friendPhone) {
                if (friendId) payload.friend_id = friendId;
                // For 1:1, we need your user ID to build the split
                const currentUser = await client.getCurrentUser();
                payload.myUserId = currentUser.id;
                payload.myFirstName = currentUser.first_name;

                // Adjust local amount to reflect personal share for 1:1
                if (splitStrategy === 'split') {
                    localAmount = parsedAmount / 2;
                } else if (splitStrategy === 'full') {
                    localAmount = 0;
                }
            }

            const swExpense = await client.createExpense(payload);
            const swId = swExpense?.id || swExpense?.expense_id;

            if (!swId) {
                // If it's an error object returned from a non-throwing client method
                if (swExpense?.errors) {
                    const errorMsg = Object.entries(swExpense.errors)
                        .map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('; ');
                    throw new Error(errorMsg);
                }
                throw new Error('Splitwise created the expense but returned an invalid response.');
            }
            externalId = swId.toString();

            if (payload.group_id) {
                const groups = await client.getGroups();
                const group = groups.find((g: any) => g.id.toString() === groupId.toString());
                finalGroupName = group ? group.name : 'Individual';
            } else {
                finalGroupName = 'Individual';
            }
        }

        const transaction = await prisma.transaction.create({
            data: {
                title,
                amount: (typeof localAmount !== 'undefined') ? localAmount : parsedAmount,
                date: new Date(date),
                category: category || 'General',
                source: postToSplitwise ? 'SPLITWISE' : (source || 'MANUAL'),
                type: type || 'EXPENSE',
                entityId: entityId || null,
                externalId: externalId,
                groupName: finalGroupName,
                currency: currency || 'USD',
                createdBy: 'YOU'
            } as any
        });

        return NextResponse.json(transaction);
    } catch (error: any) {
        console.error('CREATE_TRANSACTION_ERROR:', error.response?.data || error.message);

        // Extract Splitwise specific errors if they exist
        let message = 'Server error';
        if (error.response?.data?.errors) {
            message = Object.entries(error.response.data.errors)
                .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(', ') : val}`)
                .join('; ');
        } else {
            message = error.response?.data?.error || error.message || 'Unknown error';
        }

        return NextResponse.json({ error: `Creation failed: ${message}` }, { status: 500 });
    }
}
