import React, { useState, useEffect, useRef, useCallback } from 'react';
import OpusMediaRecorder from 'opus-media-recorder';
import './App.css'; // Ensure CSS import is after package imports

// Ensure the worker files are copied to the public folder
// These paths assume the worker files are in /public/opus-media-recorder-workers/
const workerOptions = {
  encoderWorkerPath: '/opus-media-recorder-workers/encoderWorker.umd.js',
  OggOpusEncoderWasmPath: '/opus-media-recorder-workers/OggOpusEncoder.wasm', // Needed for Ogg Opus
  WebMOpusEncoderWasmPath: '/opus-media-recorder-workers/WebMOpusEncoder.wasm', // Needed for WebM Opus
};

const WS_URL = 'ws://localhost:3001'; // Backend WebSocket server URL
const API_BASE_URL = 'http://localhost:3001'; // Backend REST API base URL

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [messages, setMessages] = useState([]);
  const [resumeText, setResumeText] = useState(''); // State for resume input
  const [jobDescriptionText, setJobDescriptionText] = useState(''); // State for JD input
  const [feedbackReport, setFeedbackReport] = useState(null); // State for feedback
  const socketRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioContextRef = useRef(null); // May need for playback later

  // --- Audio Playback Logic ---
  const audioQueue = useRef([]); // Queue for incoming audio buffers
  const isPlaying = useRef(false); // Flag to prevent concurrent playback processing
  const nextStartTime = useRef(0); // Schedule next buffer playback time

  // Define scheduleNextPlayback first as it's used by playAudioChunk's onended
  const scheduleNextPlayback = useCallback(() => {
    if (audioQueue.current.length === 0) {
      isPlaying.current = false; // No more audio to play
      console.log("Audio queue empty, stopping playback loop.");
      return;
    }

    if (!audioContextRef.current) {
        console.error("AudioContext not available in scheduleNextPlayback");
        isPlaying.current = false;
        return;
    }


    isPlaying.current = true;
    const buffer = audioQueue.current.shift(); // Get the next buffer
    const source = audioContextRef.current.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContextRef.current.destination);

    // Calculate start time: ensure it's not in the past
    const currentTime = audioContextRef.current.currentTime;
    const startTime = Math.max(currentTime, nextStartTime.current);

    // console.log(`Scheduling playback at: ${startTime.toFixed(3)}s (current: ${currentTime.toFixed(3)}s)`);
    source.start(startTime);

    // Update the time for the next buffer's start
    nextStartTime.current = startTime + buffer.duration;

    // Schedule the next check after this buffer finishes playing
    source.onended = () => {
      // Check immediately if more buffers are ready
      scheduleNextPlayback(); // Recursively call itself
    };
  }, []); // No external dependencies needed here if it only uses refs and context

  const playAudioChunk = useCallback(async (audioData) => {
    if (!audioContextRef.current) {
        console.error("AudioContext not available in playAudioChunk");
        return;
    }

    try {
      // Convert Blob to ArrayBuffer if necessary
      const arrayBuffer = audioData instanceof Blob ? await audioData.arrayBuffer() : audioData;

      // Decode the audio data
      audioContextRef.current.decodeAudioData(
        arrayBuffer,
        (buffer) => {
          audioQueue.current.push(buffer);
          // If not already playing, start processing the queue
          if (!isPlaying.current) {
            scheduleNextPlayback();
          }
        },
        (error) => {
          console.error('Error decoding audio data:', error);
          setMessages(prev => [...prev, { type: 'error', text: 'Error decoding AI audio' }]);
        }
      );
    } catch (error) {
      console.error('Error in playAudioChunk:', error);
    }
  }, [scheduleNextPlayback]); // Depends on scheduleNextPlayback
  // --- End Audio Playback Logic ---


  const connectWebSocket = useCallback(() => {
    console.log('Attempting to connect WebSocket...');
    socketRef.current = new WebSocket(WS_URL);

    socketRef.current.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      setMessages(prev => [{ type: 'status', text: 'Connected to server' }]);
      setFeedbackReport(null); // Clear feedback on new connection
    };

    socketRef.current.onmessage = (event) => {
      try { // Outer try for overall message processing
        if (event.data instanceof Blob || event.data instanceof ArrayBuffer) {
          // Handle binary audio data from AI
          // console.log(`Received AI audio chunk, size: ${event.data.size || event.data.byteLength} bytes`);
          playAudioChunk(event.data); // Use the function defined above
        } else {
          // Handle non-binary data (assume JSON or text)
          let receivedMessage;
          try { // Inner try for JSON parsing
            receivedMessage = JSON.parse(event.data);
            console.log('Received JSON message:', receivedMessage);

            if (receivedMessage.type === 'feedback') {
              console.log('Received feedback report:', receivedMessage.payload);
              setFeedbackReport(receivedMessage.payload); // Store feedback
              setMessages(prev => [...prev, { type: 'status', text: 'Feedback report received.' }]);
            } else if (receivedMessage.type === 'ai_event') {
               console.log('AI Event:', receivedMessage.payload);
               // TODO: Update UI based on AI state
               setMessages(prev => [...prev, receivedMessage]); // Add AI events to log
            } else if (receivedMessage.type === 'status' || receivedMessage.type === 'error' || receivedMessage.type === 'welcome' || receivedMessage.type === 'echo') {
               // Handle status/error/welcome/echo messages from backend
               console.log(`${receivedMessage.type}: ${receivedMessage.text || receivedMessage.message || JSON.stringify(receivedMessage.payload)}`);
               setMessages(prev => [...prev, receivedMessage]);
            } else {
               // Unknown JSON message type
               console.warn('Received unknown JSON message type:', receivedMessage.type);
               setMessages(prev => [...prev, receivedMessage]);
            }
          } catch (e) { // Catch for inner JSON parsing try
             console.warn('Received non-JSON message:', event.data);
             setMessages(prev => [...prev, { type: 'text', text: event.data }]);
          } // End of inner catch
        } // End of else for non-binary data
      } catch (error) { // Catch for outer try
          console.error('Error processing received message:', error);
        setMessages(prev => [...prev, { type: 'error', text: 'Error processing message from server' }]);
      }
    };

    socketRef.current.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
      setMessages(prev => [...prev, { type: 'error', text: `WebSocket error: ${error.message || 'Unknown error'}` }]);
    };

    socketRef.current.onclose = (event) => {
      console.log('WebSocket disconnected:', event.reason || `Code ${event.code}`);
      setIsConnected(false);
      // Don't clear feedback on disconnect
      setMessages(prev => [...prev, { type: 'status', text: `Disconnected: ${event.reason || `Code ${event.code}`}` }]);
      // Optional: Attempt to reconnect after a delay
      // setTimeout(connectWebSocket, 5000);
    };
  }, [playAudioChunk]); // Now depends on the memoized playAudioChunk

  // Initialize AudioContext
  useEffect(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
  }, []);


  useEffect(() => {
    connectWebSocket();

    // Cleanup function to close WebSocket on component unmount
    return () => {
      if (socketRef.current) {
        console.log('Closing WebSocket connection...');
        socketRef.current.close();
      }
      // Clean up media stream and recorder if component unmounts while recording
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [connectWebSocket]); // Re-run if connectWebSocket changes


  const startRecording = async () => {
    if (!isConnected || isRecording) return;

    // Clear previous feedback when starting new recording
    setFeedbackReport(null);
    setMessages(prev => prev.filter(msg => msg.type !== 'feedback')); // Clear old feedback from log too

    // Ensure AudioContext is active before starting recording/playback
    if (audioContextRef.current.state === 'suspended') {
       console.log('Resuming AudioContext...');
       await audioContextRef.current.resume();
    }
     // Reset playback queue and timing for new recording session
    audioQueue.current = [];
    isPlaying.current = false;
    nextStartTime.current = 0;


    try {
      console.log('Protocol:', window.location.protocol);
      console.log('Navigator object:', !!navigator);
      console.log('MediaDevices object:', !!navigator.mediaDevices);
      console.log('getUserMedia function:', !!navigator.mediaDevices?.getUserMedia);
      console.log('Requesting microphone access...');
      
      if (!navigator.mediaDevices) {
        throw new Error('MediaDevices API not available in this browser or context');
      }
      
      mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log('Microphone access granted.');

      // Ensure AudioContext is running (required by some browsers)
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const options = {
        // mimeType: 'audio/opus', // Original - caused 'MIME Type not supported' error
        // mimeType: 'audio/webm;codecs=opus', // Still caused 'Unknown recorder error'
        mimeType: 'audio/webm', // Try generic WebM - Check if OpenAI accepts this!
        audioBitsPerSecond: 16000, // Adjust bitrate as needed (e.g., 16kbps)
      };

      // console.log('Initializing OpusMediaRecorder with options:', options);
      // mediaRecorderRef.current = new OpusMediaRecorder(mediaStreamRef.current, options, workerOptions);
      console.log('Attempting to initialize NATIVE MediaRecorder with options:', options);
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        // If even native doesn't support it, log an error and potentially try a fallback like audio/wav if needed,
        // but for now, we'll throw to see if this basic type works.
        console.error(`Native MediaRecorder does not support MIME type: ${options.mimeType}`);
        throw new Error(`Native MediaRecorder does not support MIME type: ${options.mimeType}`);
      }
      mediaRecorderRef.current = new MediaRecorder(mediaStreamRef.current, options);


      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0 && socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
          // console.log(`Sending audio chunk, size: ${event.data.size} bytes`);
          socketRef.current.send(event.data); // Send Blob directly
        } else if (event.data.size > 0) {
           console.warn('Received recorder data but WebSocket is not open.');
        }
      };

      mediaRecorderRef.current.onerror = (event) => {
        // Safely access error details
        const errorMessage = event.error?.message || event.error?.name || 'Unknown recorder error';
        console.error('MediaRecorder error:', event.error || event);
        setMessages(prev => [...prev, { type: 'error', text: `Recorder error: ${errorMessage}` }]);
        // Attempt to stop recording on error
        if (isRecording) {
           stopRecording();
        }
      };

      mediaRecorderRef.current.onstart = () => {
        console.log('MediaRecorder started.');
        setIsRecording(true);
        setMessages(prev => [...prev, { type: 'status', text: 'Recording started...' }]);
      };

       mediaRecorderRef.current.onstop = () => {
        console.log('MediaRecorder stopped.');
        setIsRecording(false); // Ensure state is updated
        setMessages(prev => [...prev, { type: 'status', text: 'Recording stopped.' }]);
        // Clean up stream tracks after stopping
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach(track => track.stop());
          mediaStreamRef.current = null;
        }
        mediaRecorderRef.current = null; // Clean up recorder instance
      };

      // Send start_interview command to backend
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: 'start_interview' }));
        console.log('Sent start_interview command.');
      } else {
         throw new Error('WebSocket not connected, cannot start interview.');
      }

      mediaRecorderRef.current.start(100); // Start recording and trigger ondataavailable every 100ms

    } catch (err) {
      console.error('Error starting recording:', err);
      setMessages(prev => [...prev, { type: 'error', text: `Error starting recording: ${err.message}` }]);
      // Clean up in case of partial success
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      console.log('Stopping MediaRecorder...');
      mediaRecorderRef.current.stop(); // This will trigger onstop handler
    } else {
      console.warn('Recorder not active or already stopped.');
      // Ensure state consistency if stop is called unexpectedly
      setIsRecording(false);
       if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach(track => track.stop());
          mediaStreamRef.current = null;
        }
    }

     // Send stop_interview command to backend
     if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: 'stop_interview' }));
        console.log('Sent stop_interview command.');
      }
  };

  // --- Context Submission Logic ---
  const submitContext = async () => {
    if (!resumeText || !jobDescriptionText) {
      setMessages(prev => [...prev, { type: 'error', text: 'Please provide both resume and job description text.' }]);
      return;
    }
    setMessages(prev => [...prev, { type: 'status', text: 'Submitting context...' }]);
    try {
      const response = await fetch(`${API_BASE_URL}/api/context`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // TODO: Add Authorization header if auth is implemented
        },
        body: JSON.stringify({ resumeText, jobDescriptionText }),
      });

      const result = await response.json();

      if (response.ok) {
        console.log('Context submitted successfully:', result);
        setMessages(prev => [...prev, { type: 'status', text: 'Context submitted successfully. Summary processing started.' }]);
      } else {
        console.error('Error submitting context:', result);
        setMessages(prev => [...prev, { type: 'error', text: `Error submitting context: ${result.error || 'Unknown error'}` }]);
      }
    } catch (error) {
      console.error('Network error submitting context:', error);
      setMessages(prev => [...prev, { type: 'error', text: `Network error submitting context: ${error.message}` }]);
    }
  };
  // --- End Context Submission Logic ---


  return (
    <div className="App">
      <header className="App-header">
        <h1>VocaHire Coach</h1>
        <p>Connection Status: {isConnected ? 'Connected' : 'Disconnected'}</p>

        {/* Context Input Section */}
        <div style={{ margin: '20px 0', width: '80%', border: '1px solid gray', padding: '10px' }}>
          <h2>Interview Context</h2>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <div style={{ flex: 1, marginRight: '5px' }}>
              <label htmlFor="resumeText">Paste Resume Text:</label><br />
              <textarea
                id="resumeText"
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                rows={10}
                style={{ width: '95%', padding: '5px' }}
                placeholder="Paste your resume text here..."
              />
            </div>
            <div style={{ flex: 1, marginLeft: '5px' }}>
              <label htmlFor="jobDescriptionText">Paste Job Description:</label><br />
              <textarea
                id="jobDescriptionText"
                value={jobDescriptionText}
                onChange={(e) => setJobDescriptionText(e.target.value)}
                rows={10}
                style={{ width: '95%', padding: '5px' }}
                placeholder="Paste the target job description here..."
              />
            </div>
          </div>
          <button onClick={submitContext}>Submit Context for Personalization</button>
        </div>

        {/* Recording Controls Section */}
        <div style={{ margin: '20px 0' }}>
          <h2>Interview Practice</h2>
          <button onClick={startRecording} disabled={!isConnected || isRecording} style={{ marginRight: '10px' }}>
            Start Interview Practice
          </button>
          <button onClick={stopRecording} disabled={!isConnected || !isRecording}>
            Stop Interview Practice
          </button>
          <p>Status: {isRecording ? 'Interview in progress...' : 'Idle'}</p>
        </div>

        {/* Feedback Report Section */}
        {feedbackReport && (
          <div style={{ margin: '20px 0', width: '80%', border: '1px solid blue', padding: '10px', textAlign: 'left' }}>
            <h2>Feedback Report</h2>
            <p><strong>Duration:</strong> {feedbackReport.durationMinutes} minutes</p>
            <p><strong>Speaking Pace:</strong> {feedbackReport.wpm} WPM</p>
            <p><strong>Filler Words:</strong> {feedbackReport.fillerCount}</p>
            <h3>Transcript:</h3>
            <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: '#eee', padding: '10px', maxHeight: '200px', overflowY: 'auto' }}>
              {feedbackReport.transcript}
            </pre>
          </div>
        )}

        {/* Messages/Status Display */}
        <div style={{ marginTop: '20px', textAlign: 'left', maxHeight: '300px', overflowY: 'scroll', border: '1px solid #555', padding: '10px', width: '80%', background: '#333', color: '#eee', fontFamily: 'monospace' }}>
          <h2>Log / Status:</h2>
          {messages.map((msg, index) => (
            <div key={index} style={{ margin: '5px 0', padding: '5px', background: '#444', borderRadius: '3px', whiteSpace: 'pre-wrap', wordBreak: 'break-all', borderLeft: msg.type === 'error' ? '3px solid red' : (msg.type === 'status' ? '3px solid lightblue' : '3px solid grey') }}>
              {/* Display simple text for status/error, stringify others */}
              {(msg.type === 'status' || msg.type === 'error') ? `[${msg.type.toUpperCase()}] ${msg.text || msg.message}` : JSON.stringify(msg, null, 2)}
            </div>
          ))}
        </div>
      </header>
    </div>
  );
}

export default App;
