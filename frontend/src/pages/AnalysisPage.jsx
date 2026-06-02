import React, { useState, useRef, useEffect, useContext } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { AuthContext } from '../context/AuthContext';
import SuggestionCard from '../components/SuggestionCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Camera, Check, RefreshCw, Video } from 'lucide-react';
import { PulseLoader } from 'react-spinners';

const AnalysisPage = () => {
  const { user } = useContext(AuthContext);
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [imageBlob, setImageBlob] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [visualFeedback, setVisualFeedback] = useState(null);
  const [displayedImage, setDisplayedImage] = useState(null);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const startCamera = async () => {
    try {
      const streamData = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(streamData);
    } catch (err) {
      setError('Could not access camera. Please check permissions.');
    }
  };

  const handleCaptureImage = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => setImageBlob(blob), 'image/jpeg');
  };

  const handleAnalyze = async () => {
    if (!imageBlob) {
      setError('Please capture an image before analyzing.');
      return;
    }

    setAnalyzing(true);
    setError('');
    setVisualFeedback(null);
    setDisplayedImage(URL.createObjectURL(imageBlob));

    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }

    const formData = new FormData();
    formData.append('image', imageBlob, 'interview-headshot.jpg');

    const config = {
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    };

    try {
      const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/api/analyze/all`, formData, config);
      setVisualFeedback(data.visualFeedback);
    } catch (err) {
      setError(err.response?.data?.error || 'An error occurred during analysis. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleTryAgain = () => {
    window.location.reload();
  };

  if (analyzing) {
    return (
      <div className="flex flex-col gap-4 justify-center items-center h-[calc(100vh-120px)]">
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
          <PulseLoader color="hsl(var(--foreground))" size={20} />
        </motion.div>
        <motion.p className="text-lg text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          Analyzing your photo...
        </motion.p>
      </div>
    );
  }

  if (visualFeedback) {
    return (
      <motion.div className="container mx-auto p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <h1 className="text-3xl font-bold text-center text-amber-400 mb-8">Visual Feedback Report</h1>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="flex flex-col items-center gap-4">
            <img src={displayedImage} alt="Analysis snapshot" className="rounded-2xl shadow-2xl max-w-full border border-slate-700" />
            <Button onClick={handleTryAgain} className="w-full max-w-xs">
              <RefreshCw className="mr-2 h-4 w-4" /> Analyze Again
            </Button>
          </div>
          <div className="flex flex-col gap-6">
            <SuggestionCard title="Visual Presentation" suggestions={visualFeedback} />
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="text-amber-300 container mx-auto p-6">
      <h1 className="text-3xl font-bold text-center mb-3">Interview Simulator</h1>
      <p className="text-center text-muted-foreground mb-8">Capture a strong headshot and receive clear, structured visual feedback.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Camera /> Visual Check</CardTitle>
            <CardDescription>Position yourself for a professional headshot.</CardDescription>
          </CardHeader>
          <CardContent className="flex-grow flex flex-col">
            <div className="aspect-video bg-muted rounded-xl mb-4 flex items-center justify-center p-4">
              {error ? (
                <p className="text-destructive text-center">{error}</p>
              ) : stream ? (
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full rounded-xl" />
              ) : (
                <p className="text-sm text-muted-foreground">Press "Start Camera" to begin</p>
              )}
            </div>
            <div className="mt-auto space-y-3">
              {!stream && (
                <Button onClick={startCamera} className="w-full py-2 px-4 rounded border-2 border-slate-700 hover:border-amber-400">
                  <Video className="mr-2 h-4 w-4" /> Start Camera
                </Button>
              )}
              {stream && !imageBlob && (
                <Button onClick={handleCaptureImage} className="w-full py-2 px-4 rounded border-2 border-slate-700 hover:border-amber-400">
                  <Camera className="mr-2 h-4 w-4" /> Capture Image
                </Button>
              )}
              {imageBlob && (
                <p className="text-center text-green-500 font-semibold flex items-center justify-center gap-2">
                  <Check /> Image Captured!
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader>
            <CardTitle>How it works</CardTitle>
            <CardDescription>Upload only your image for the visual check.</CardDescription>
          </CardHeader>
          <CardContent className="flex-grow">
            <ul className="list-disc list-inside space-y-3 text-muted-foreground">
              <li>Use your webcam to capture a professional framing.</li>
              <li>Focus on lighting, posture, and background.</li>
              <li>Analyze the result with a single click.</li>
            </ul>
          </CardContent>
          <div className="px-4 pb-4">
            <Button onClick={handleAnalyze} className="w-full py-2 px-4 rounded border-2 border-slate-700 hover:border-amber-400" disabled={!imageBlob || analyzing}>
              {analyzing ? 'Analyzing...' : 'Analyze Photo'}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AnalysisPage;
