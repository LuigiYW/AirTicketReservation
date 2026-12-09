import {useState} from 'react';

function AuthForms({onLoginSuccess}) {
    const [role, setRole] = useState('customer');
    const [mode, setMode] = useState('login');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        if (loading) return; // prevents double clicks

        setMessage('');
        setLoading(true);
        const formData = new FormData(event.currentTarget);
        const data = Object.fromEntries(formData.entries());

        if (role == 'staff' && mode == 'register') {
            data.phone_numbers = data.phone_numbers.split(',').map(phone => phone.trim()).filter(phone => phone != '');
        } // split by commas, trim any leftover spaces, filter out any blanks

        let endpoint;
        if (mode == 'register') {
            endpoint = `/register/${role}`;
        } else {
            endpoint = `/login/${role}`;
        }

        try {
            const response = await fetch(
                `http://localhost:3000${endpoint}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-type': 'application/json'
                    },
                    credentials: 'include',
                    body: JSON.stringify(data)
                }
            );

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || 'something went wrong');
            }
            setMessage(result.message);

            if (mode == 'login') {
                onLoginSuccess();
            }
            
        } catch(error) {
            console.error(error.message);
            setMessage(error.message)
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <h2>Account</h2>
            <label>
                Account type:
                <select
                    value={role}
                    onChange={event => setRole(event.currentTarget.value)}
                >
                    <option value="customer">Customer</option>
                    <option value="staff">Airline Staff</option>
                </select>
            </label>

            <br/>

            <button onClick={() =>{
                setMode('login');
                setMessage('');
            }}> Login </button>

            <button onClick={() =>{
                setMode('register');
                setMessage('');
            }}> Register </button>

            <h3> {mode == 'register'? 'Register' : 'Login'} </h3>

            <form onSubmit={handleSubmit}>
                {mode == 'register' && role == 'customer' && ( 
                    <>
                        <input name="name" placeholder="Full name" required/>
                        <input name="email" type="email" placeholder="Email" required/>
                        <input name="password" type="password" placeholder="Password" required/>
                        <input name="building_number" placeholder="Building number" required/>
                        <input name="street" placeholder="Street" required/>
                        <input name="city" placeholder="City" required/>
                        <input name="state" placeholder="State" required/>
                        <input name="phone_number" placeholder="Phone number" required/>

                        <input name="passport_number" placeholder="Passport number" required/>
                        <label> Passport expiration date:
                            <input name="passport_expiration" type="date" placeholder="Passport expiration" required/>
                        </label>
                        <input name="passport_country" placeholder="Passport country" required/>
                        <label> Birth date: 
                            <input name="date_of_birth" type="date" placeholder="Birth date" required/>
                        </label>
                    </>
                )}

                {mode == 'register' && role == 'staff' && (
                    <>
                        <input name="first_name" placeholder="First name" required/>
                        <input name="last_name" placeholder="Last name" required/>
                        <input name="email" type="email" placeholder="Email" required/>
                        <input name="username" placeholder="Username" required/>
                        <input name="password" type="password" placeholder="Password" required/>
                        <input name="airline_name" placeholder="Airline Namer" required/>
                        <label>
                            Birth date:
                            <input name="date_of_birth" type="date" placeholder="Birth date" required/>
                        </label>
                        <input name="phone_numbers" placeholder="Phone Numbers (Separate by comma)" required/>
                    </>
                )}

                {mode == 'login' && role == 'customer' && ( 
                    <>
                        <input name="email" type="email" placeholder="Email" required/>
                        <input name="password"  type="password" placeholder="Password" required/>
                    </>
                )}

                {mode == 'login' && role == 'staff' && ( 
                    <>
                        <input name="username" placeholder="Username" required/>
                        <input name="password"  type="password" placeholder="Password" required/>
                    </>
                )}

                <button type="submit" disabled={loading}> {mode == 'register' ? 'Create Account' : 'Login'} </button>
            </form>
            <p> {message} </p>
        </>
    );
}

export default AuthForms;