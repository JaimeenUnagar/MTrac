import axios from 'axios';

export class SplitwiseClient {
    private apiKey: string;

    constructor(apiKey: string) {
        this.apiKey = apiKey;
    }

    private get headers() {
        return {
            'Authorization': `Bearer ${this.apiKey}`
        };
    }

    async getCurrentUser() {
        const response = await axios.get('https://secure.splitwise.com/api/v3.0/get_current_user', {
            headers: this.headers
        });
        return response.data.user;
    }

    async getExpenses(limit = 100, offset = 0) {
        const response = await axios.get(`https://secure.splitwise.com/api/v3.0/get_expenses?limit=${limit}&offset=${offset}`, {
            headers: this.headers
        });
        return response.data.expenses;
    }

    async getExpense(id: string) {
        const response = await axios.get(`https://secure.splitwise.com/api/v3.0/get_expense/${id}`, {
            headers: this.headers
        });
        return response.data.expense;
    }

    async getGroups() {
        const response = await axios.get('https://secure.splitwise.com/api/v3.0/get_groups', {
            headers: this.headers
        });
        return response.data.groups;
    }

    async getFriends() {
        const response = await axios.get('https://secure.splitwise.com/api/v3.0/get_friends', {
            headers: this.headers
        });
        return response.data.friends;
    }

    async createExpense(data: {
        description: string;
        cost: string;
        group_id?: number | string;
        friend_id?: number | string;
        friendEmail?: string;
        friendPhone?: string;
        myUserId?: number | string;
        myFirstName?: string;
        currency_code?: string;
        date?: string;
        category_id?: number;
        split_equally?: boolean;
        splitStrategy?: 'split' | 'full';
    }) {
        const params = new URLSearchParams();

        // Ensure cost is a rigorous string
        const totalAmount = parseFloat(data.cost);
        const costStr = totalAmount.toFixed(2);

        params.append('description', data.description);
        params.append('cost', costStr);
        if (data.currency_code) params.append('currency_code', data.currency_code.toUpperCase());
        if (data.date) params.append('date', data.date);
        if (data.category_id) params.append('category_id', data.category_id.toString());

        // Group mode
        if (data.group_id && data.group_id.toString() !== '0') {
            params.append('group_id', data.group_id.toString());
            params.append('split_equally', 'true');
        }
        // 1:1 Split mode
        else if (data.myUserId) {
            const totalCents = Math.round(totalAmount * 100);
            let myOwedCents: number;
            let friendOwedCents: number;

            if (data.splitStrategy === 'full') {
                myOwedCents = 0;
                friendOwedCents = totalCents;
            } else {
                myOwedCents = Math.floor(totalCents / 2);
                friendOwedCents = totalCents - myOwedCents;
            }

            const myOwed = (myOwedCents / 100).toFixed(2);
            const friendOwed = (friendOwedCents / 100).toFixed(2);

            // USER 0 (THE PAYER - YOU)
            params.append('users__0__user_id', data.myUserId.toString());
            params.append('users__0__paid_share', costStr);
            params.append('users__0__owed_share', myOwed);
            if (data.myFirstName) {
                params.append('users__0__first_name', data.myFirstName);
            }

            // USER 1 (THE FRIEND)
            if (data.friend_id && data.friend_id.toString() !== "") {
                params.append('users__1__user_id', data.friend_id.toString());
            } else {
                let friendIdentifierAdded = false;

                if (data.friendEmail && data.friendEmail.trim() !== "") {
                    params.append('users__1__email', data.friendEmail.trim());
                    params.append('users__1__first_name', data.friendEmail.trim().split('@')[0]);
                    params.append('users__1__last_name', '(MTrac)');
                    friendIdentifierAdded = true;
                }

                if (data.friendPhone && data.friendPhone.trim() !== "") {
                    params.append('users__1__phone', data.friendPhone.trim());
                    params.append('users__1__phone_number', data.friendPhone.trim());

                    if (!friendIdentifierAdded) {
                        params.append('users__1__first_name', 'MTrac');
                        params.append('users__1__last_name', 'Friend');
                        friendIdentifierAdded = true;
                    }
                }

                if (!friendIdentifierAdded) {
                    throw new Error("Missing friend identifier (ID, Email, or Phone)");
                }
            }

            params.append('users__1__paid_share', '0.00');
            params.append('users__1__owed_share', friendOwed);
        }

        try {
            const response = await axios.post('https://secure.splitwise.com/api/v3.0/create_expense', params, {
                headers: {
                    ...this.headers,
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            if (response.data.expenses && response.data.expenses.length > 0) {
                return response.data.expenses[0];
            } else if (response.data.expense) {
                return response.data.expense;
            }
            return response.data;
        } catch (error: any) {
            console.error('[SplitwiseClient] Create Error:', error.response?.data || error.message);
            throw error;
        }
    }

    async deleteExpense(id: string) {
        const response = await axios.post(`https://secure.splitwise.com/api/v3.0/delete_expense/${id}`, {}, {
            headers: this.headers
        });
        return response.data;
    }

    async updateExpense(id: string, data: any) {
        const params = new URLSearchParams();

        // Loop through everything in data and append to params
        // This allows for nested user fields like users__0__owed_share
        Object.keys(data).forEach(key => {
            if (data[key] !== undefined && data[key] !== null) {
                params.append(key, data[key].toString());
            }
        });

        const response = await axios.post(`https://secure.splitwise.com/api/v3.0/update_expense/${id}`, params, {
            headers: {
                ...this.headers,
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        });

        if (response.data.expenses && response.data.expenses.length > 0) {
            return response.data.expenses[0];
        } else if (response.data.expense) {
            return response.data.expense;
        }
        return response.data;
    }
}
