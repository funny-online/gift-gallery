#!/bin/sh
# 合成音画：sh make.sh 帧目录 声音目录 输出.mp4 [crf=16]
set -e
F=$1; A=$2; O=$3; Q=${4:-16}
# 母带：先量响度，再定增益并限幅，目标约 -14 LUFS、真峰值 -1 dBTP
G=0; for i in 1 2 3; do L=$(ffmpeg -hide_banner -nostats -i "$A/mix.wav" -af "volume=${G}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=80:level=0,aresample=48000,ebur128" -f null - 2>&1 | awk '/I:/{v=$2} END{print v}'); G=$(awk "BEGIN{print $G + (-14 - ($L))}"); done
ffmpeg -v error -y -i "$A/mix.wav" -af "volume=${G}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=80:level=0,aresample=48000" -c:a pcm_s24le "$A/master.wav"
ffmpeg -v error -y -framerate 30 -i "$F/%05d.jpg" -i "$A/master.wav" -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf "$Q" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -shortest -movflags +faststart "$O"
echo "增益 ${G} dB"
