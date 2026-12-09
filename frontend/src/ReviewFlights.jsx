import {useState, useEffect} from 'react';

function ReviewFlights() {
    const[flights, setFlights] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [show, setShow] = useState(false);

    // key of expanded flight
    const[expandedFlight, setExpandedFlight] = useState(null);

    const[rating, setRating] = useState('');
    const[comment, setComment] = useState('');
    const [reviewError, setReviewError] = useState('');
    const [reviewMessage, setReviewMessage] = useState('');

    function getFlightKey(flight) {
        return `${flight.airline_name},${flight.flight_number},${flight.depart_date},${flight.depart_time}`
    } // primary key fo flight

    // fetch previosu flights
    async function fetchPrev() {
        try {
            const response = await fetch(
                `http://localhost:3000/customer/flights/previous`,
                {
                    credentials: 'include'
                }
            );

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'couldnt retrieve flights');
            }
            setFlights(data);
        } catch(error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchPrev();
    }, [])

    // expand / collpase a flight
    function toggleFlight(flight) {
        const key = getFlightKey(flight);
        
        // if was exapnded, set to null
        setExpandedFlight(previous =>
            previous == key ? null : key
        );

        setRating('');
        setComment('');
        setReviewError('');
        setReviewMessage('');
    }

    // submit review
    async function submitReview(event, flight) {
        event.preventDefault();
        setReviewError('');
        setReviewMessage('');

        try {
            const response = await fetch(
                `http://localhost:3000/customer/review`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    credentials: 'include',
                    body: JSON.stringify({
                        airline_name: flight.airline_name,
                        flight_number: flight.flight_number,
                        depart_date: flight.depart_date,
                        depart_time: flight.depart_time,
                        rating: Number(rating),
                        comment: comment
                    })
                }
            );
            const data = await response.json();  
            if (!response.ok) {
                throw new Error(data.error || 'couldnt post review');
            }

            // find the flight in our flights, update it with destructured flight, rating, and comment
            setFlights(previous => previous.map(item =>
                getFlightKey(item) == getFlightKey(flight) ? {
                    ...item,
                    rating: Number(rating),
                    comment: comment || null
                } : item
            ));
            setReviewMessage(data.message);
            setRating('');
            setComment('');
        } catch(error) {
            setReviewError(error.message);
        }
    }

    if (loading) {
        return <p>Loading previous flights...</p>;
    }
    if (error) {
        return <p>{error}</p>;
    }
    return (
        <>
            <button onClick={() => setShow(!show)}> Show previous flights? </button>
            {flights.length == 0 && show && (
                <p> You have no past flights. </p>
            )}
            {flights.length > 0 && show && (
                <div>
                    <table border="1" cellPadding="10">
                        <thead>
                            <tr>
                                <th>Airline</th>
                                <th>Flight Number</th>
                                <th>Airports</th>
                                <th>Departure Date</th>
                                <th>Status</th>
                                <th>Review</th>
                            </tr>
                        </thead>
                        <tbody>
                            {flights.map(flight => {
                                const flightKey = getFlightKey(flight);
                                const expanded = (expandedFlight == flightKey) // key of expandedFlight
                                const alreadyReviewed = flight.rating != null;
                                return (
                                    <>
                                        <tr key={flightKey}>
                                            <td>{flight.airline_name}</td>
                                            <td>{flight.flight_number}</td>
                                            <td>{flight.depart_airport} to {flight.arrive_airport}</td>
                                            <td>{new Date(flight.depart_date).toLocaleDateString()}</td>
                                            <td>{flight.status}</td>
                                            <td>
                                                <button onClick={() => toggleFlight(flight)}>
                                                    {expanded ? 'Close' : 'View Review'}
                                                </button>
                                            </td>
                                        </tr>
                                        {expanded && (
                                            <tr>
                                                <td colSpan={6}>
                                                    {alreadyReviewed ? (
                                                        <div>
                                                            <h4> Your Review </h4>
                                                            <p>Rating: {flight.rating}/10</p>
                                                            <p>Comment: {flight.comment || 'No comment given'}</p>
                                                        </div>    
                                                    ) : (
                                                        <form onSubmit={event => submitReview(event, flight)}>
                                                            <h4> Write a Review</h4>
                                                            <div>
                                                                <label> Rating (0 - 10): 
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        max="10"
                                                                        step="1"
                                                                        value={rating}
                                                                        onChange={event => setRating(event.currentTarget.value)}
                                                                        required
                                                                    />
                                                                </label>
                                                            </div>
                                                            <div>
                                                                <label> Comment:
                                                                    <textarea
                                                                        value={comment}
                                                                        onChange={event => setComment(event.currentTarget.value)}
                                                                        maxLength="500"
                                                                    />
                                                                </label>
                                                            </div>
                                                            <button type="submit"> Submit Review </button>
                                                        </form>
                                                    )}
                                                    {reviewError && <p>{reviewError}</p>}
                                                    {reviewMessage && <p>{reviewMessage}</p>}
                                                </td>
                                            </tr>
                                        )}
                                    </>
                                )}
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    )
}

export default ReviewFlights;