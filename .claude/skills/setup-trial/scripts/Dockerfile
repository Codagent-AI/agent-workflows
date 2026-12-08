FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates sudo \
 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -s /bin/bash dev && echo 'dev:devpass' | chpasswd && usermod -aG sudo dev
USER dev
WORKDIR /home/dev
CMD ["sleep", "infinity"]
