import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { SplitwiseClient } from '@/lib/splitwise';

export async function POST(req: Request) {
    try {
        const { apiKey } = await req.json();
        if (!apiKey) return NextResponse.json({ error: 'API Key is required' }, { status: 400 });

        const client = new SplitwiseClient(apiKey);
        const [currentUser, expenses, groups] = await Promise.all([
            client.getCurrentUser(),
            client.getExpenses(500),
            client.getGroups()
        ]);

        // Map group IDs to names
        const groupMap = groups.reduce((acc: any, g: any) => {
            acc[g.id] = g.name;
            return acc;
        }, {});

        const syncedTransactions = await Promise.all(
            expenses.map(async (exp: any) => {
                // Find the current user's specific share in this expense
                // Skip deleted expenses
                if (exp.deleted_at) return null;

                const userShare = exp.users.find((u: any) => u.user_id === currentUser.id);
                if (!userShare) return null;

                const isSettlement = exp.payment === true;
                let amount = 0;

                if (isSettlement) {
                    // For settlements, we care if we either paid or received money
                    const paid = parseFloat(userShare.paid_share || '0');
                    const owed = parseFloat(userShare.owed_share || '0');
                    // The amount is the total flow (positive for what we paid, negative for what we received)
                    // But usually, we want to see the absolute value of the settlement in the list
                    amount = Math.abs(paid !== 0 ? paid : owed);

                    // If we didn't participate in this settlement flow, skip it
                    if (paid === 0 && owed === 0) return null;
                } else {
                    // For regular expenses, the "amount" usually represents our personal share
                    const paid = parseFloat(userShare.paid_share || '0');
                    const owed = parseFloat(userShare.owed_share || '0');

                    if (paid > 0 || owed > 0) {
                        amount = owed;
                    } else {
                        // Skip if we didn't pay and don't owe
                        return null;
                    }
                }

                const groupName = exp.group_id && groupMap[exp.group_id] ? groupMap[exp.group_id] : 'Individual';

                // Construct a "perfect" description
                let perfectedTitle = exp.description;

                // If it's a generic "Payment", try to make it more descriptive
                if ((perfectedTitle.toLowerCase() === 'payment' || perfectedTitle.toLowerCase() === 'settlement') && exp.payment) {
                    const payer = exp.users.find((u: any) => parseFloat(u.paid_share) > 0);
                    const receiver = exp.users.find((u: any) => parseFloat(u.owed_share) < 0);

                    if (payer && receiver) {
                        const payerName = payer.user.id === currentUser.id ? 'You' : payer.user.first_name;
                        const receiverName = receiver.user.id === currentUser.id ? 'you' : receiver.user.first_name;
                        perfectedTitle = `${payerName} paid ${receiverName}`;
                    }
                } else if (!exp.payment && exp.users.length === 2) {
                    // For regular 1:1 expenses, add "with [Name]" to show who you split with
                    const otherUser = exp.users.find((u: any) => u.user_id !== currentUser.id);
                    if (otherUser) {
                        perfectedTitle = `${perfectedTitle} (with ${otherUser.user.first_name})`;
                    }
                }

                // Append notes/details if they exist and description is short
                if (exp.details && perfectedTitle.length < 30 && !perfectedTitle.includes(exp.details)) {
                    perfectedTitle = `${perfectedTitle} - ${exp.details}`;
                }

                const creatorName = exp.created_by?.first_name || 'System';
                const displayCreator = exp.created_by?.id === currentUser.id ? 'YOU' : creatorName.toUpperCase();

                const txData = {
                    title: perfectedTitle,
                    amount: amount,
                    date: new Date(exp.date),
                    category: exp.category?.name || 'General',
                    groupName: groupName,
                    source: 'SPLITWISE',
                    externalId: exp.id.toString(),
                    createdBy: displayCreator,
                    type: isSettlement ? 'SETTLEMENT' : 'EXPENSE',
                };

                return (prisma.transaction as any).upsert({
                    where: { id: `sw_${exp.id}` },
                    update: {
                        title: txData.title,
                        amount: txData.amount,
                        date: txData.date,
                        category: txData.category,
                        groupName: txData.groupName,
                        createdBy: txData.createdBy,
                        type: txData.type,
                    },
                    create: {
                        id: `sw_${exp.id}`,
                        ...txData
                    },
                });
            })
        );

        const validSynced = syncedTransactions.filter(t => t !== null);
        const syncedIds = expenses.map((exp: any) => `sw_${exp.id}`);

        // Cleanup: Remove local Splitwise transactions that weren't in the current 500 fetched
        // but only if they are relatively recent (since the oldest expense we fetched).
        if (expenses.length > 0) {
            // Get the date of the oldest expense we fetched, minus 1 day for safety
            const lastExpDate = new Date(expenses[expenses.length - 1].date);
            const cleanupDateLimit = new Date(lastExpDate.getTime() - (24 * 60 * 60 * 1000));

            const deleted = await prisma.transaction.deleteMany({
                where: {
                    source: 'SPLITWISE',
                    id: { notIn: syncedIds },
                    date: { gte: cleanupDateLimit }
                }
            });
            console.log(`Sync Cleanup: Removed ${deleted.count} stale Splitwise transactions since ${cleanupDateLimit.toISOString()}`);
        }

        return NextResponse.json({ success: true, count: validSynced.length });
    } catch (error: any) {
        console.error('FULL SYNC ERROR LOG:', error);
        const errorMessage = error.response?.data?.error || error.message || 'Unknown error';
        return NextResponse.json({ error: `Sync failed: ${errorMessage}` }, { status: 500 });
    }
}
