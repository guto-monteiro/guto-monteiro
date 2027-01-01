FROM ruby:4.0.0-slim-trixie@sha256:fe89c3e461b5258352ed5cbe0355fe239a0c7d0ca6c4d9fa22537b98d4432a6c

RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential git imagemagick libssl-dev pkg-config zlib1g-dev \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --uid 1000 --shell /bin/bash jekyll

ENV BUNDLE_FROZEN=true \
    JEKYLL_ENV=development \
    LANG=C.UTF-8
WORKDIR /srv/jekyll
COPY Gemfile Gemfile.lock ./
RUN gem install --no-document bundler -v 2.6.9 \
 && bundle install --retry 3 \
 && chmod -R go-w /usr/local/bundle
COPY --chmod=755 bin/entry_point.sh /usr/local/bin/jekyll-preview

USER jekyll
EXPOSE 8080 35729
CMD ["jekyll-preview", "--destination", "/tmp/jekyll-site"]
